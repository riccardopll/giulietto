import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  CLEAR_MS,
  createSceneQueue,
  dealMs,
  GATHER_MS,
  LAND_MS,
  PLAY_MS,
  SET_MS,
  SWEEP_MS,
  TALLY_MS,
  WON_MS,
  type Scene,
} from "../../mobile/src/match/scene";
import {
  bid,
  play,
  ROUND_PAUSE_MS,
  tick,
  TRICK_PAUSE_MS,
  view,
  type Game,
} from "../../src/shared/game";
import { gameFixture } from "./helpers";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

function sender(game: Game, show: (scene: Scene) => void) {
  const queue = createSceneQueue(show);
  return () => {
    game.revision++;
    queue.push(view(structuredClone(game), "p0"));
  };
}

test("plays a burst of snapshots in order and lets each animation finish", () => {
  const game = gameFixture([
    [1, 2],
    [11, 12],
  ]);
  for (const id of game.order) bid(game, id, 0, 100);
  const shown: string[] = [];
  const send = sender(game, (scene) =>
    shown.push(`${scene.game.trick.length}:${scene.stage}:${scene.live ? "live" : "stale"}`),
  );

  send();
  play(game, "p0", 1, undefined, 100);
  send();
  play(game, "p1", 11, undefined, 100);
  send();
  tick(game, game.deadline);
  send();

  expect(shown).toEqual(["0:table:live"]);
  vi.advanceTimersByTime(0);
  expect(shown.slice(1)).toEqual(["1:table:stale"]);
  vi.advanceTimersByTime(PLAY_MS - 1);
  expect(shown).toHaveLength(2);
  vi.advanceTimersByTime(1);
  expect(shown.slice(2)).toEqual(["2:table:stale"]);
  vi.advanceTimersByTime(LAND_MS + WON_MS + GATHER_MS + SWEEP_MS - 1);
  expect(shown.slice(3)).toEqual(["2:won:stale", "2:gather:stale", "2:sweep:stale"]);
  vi.advanceTimersByTime(1);
  expect(shown.slice(6)).toEqual(["0:table:live"]);
});

test("keeps one entity for a card from the hand to the winner's pile", () => {
  const game = gameFixture([
    [1, 2],
    [11, 12],
  ]);
  for (const id of game.order) bid(game, id, 0, 100);
  const scenes: Scene[] = [];
  const send = sender(game, (scene) => scenes.push(scene));
  const spot = (card: number) => scenes.at(-1)?.cards.find((entity) => entity.card === card);

  send();
  const key = spot(1)?.key;
  expect(spot(1)?.spot.zone).toBe("hand");
  play(game, "p0", 1, undefined, 100);
  send();
  vi.runAllTimers();
  expect(spot(1)).toMatchObject({ key, spot: { zone: "trick", index: 0 } });
  play(game, "p1", 11, undefined, 100);
  send();
  tick(game, game.deadline);
  send();
  vi.runAllTimers();
  expect(spot(1)).toMatchObject({ key, owner: "p1", spot: { zone: "pile", pile: 0, index: 0 } });
  expect(new Set(scenes.at(-1)?.cards.map((entity) => entity.key)).size).toBe(4);
});

test("sets the table, deals, then scores a round inside the server pause", () => {
  const game = gameFixture([[1], [11]]);
  const shown: string[] = [];
  const send = sender(game, (scene) => shown.push(scene.stage));

  send();
  expect(shown).toEqual(["set"]);
  vi.advanceTimersByTime(SET_MS);
  expect(shown).toEqual(["set", "deal"]);
  vi.advanceTimersByTime(dealMs(2));
  expect(shown).toEqual(["set", "deal", "table"]);

  bid(game, "p0", 0, 100);
  bid(game, "p1", 0, 100);
  tick(game, game.deadline);
  tick(game, game.deadline);
  tick(game, game.deadline);
  expect(game.phase).toBe("results");
  vi.runAllTimers();
  send();
  expect(shown.at(-1)).toBe("tally");
  vi.advanceTimersByTime(TALLY_MS - 1);
  expect(shown.at(-1)).toBe("tally");
  vi.advanceTimersByTime(1);
  expect(shown.at(-1)).toBe("clear");
});

test("fits the choreography within the server pauses", () => {
  expect(LAND_MS + WON_MS + GATHER_MS + SWEEP_MS).toBeLessThanOrEqual(TRICK_PAUSE_MS);
  expect(TALLY_MS + CLEAR_MS + SET_MS).toBeLessThan(ROUND_PAUSE_MS);
});
