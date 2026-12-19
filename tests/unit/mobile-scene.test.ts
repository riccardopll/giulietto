import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  BID_MS,
  CLEAR_MS,
  createSceneQueue,
  dealMs,
  GATHER_MS,
  LAND_MS,
  PLAY_MS,
  RESULT_MS,
  SWEEP_MS,
  WON_MS,
  type Scene,
} from "../../mobile/src/match/scene";
import {
  bid,
  deal,
  play,
  ROUND_PAUSE_MS,
  tick,
  TRICK_PAUSE_MS,
  view,
  type Game,
} from "../../src/shared/game";
import { gameFixture, seedRandom } from "./helpers";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function watch(game: Game) {
  const shown: string[] = [];
  const label = (scene: Scene) =>
    `${scene.game.round}:${scene.game.phase}:${scene.stage}:${scene.live ? "live" : "stale"}`;
  const queue = createSceneQueue((scene) => shown.push(label(scene)));
  const send = () => {
    game.revision++;
    queue.push(view(structuredClone(game), "p0"));
  };
  return { shown, send };
}

test("plays a burst of snapshots in order and lets each animation finish", () => {
  const game = gameFixture([
    [1, 2],
    [11, 12],
  ]);
  for (const id of game.order) bid(game, id, 0, 100);
  const shown: string[] = [];
  const queue = createSceneQueue((scene) =>
    shown.push(`${scene.game.trick.length}:${scene.stage}:${scene.live ? "live" : "stale"}`),
  );
  const send = () => {
    game.revision++;
    queue.push(view(structuredClone(game), "p0"));
  };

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

test("fits the choreography after a trick within the server pause", () => {
  expect(LAND_MS + WON_MS + GATHER_MS + SWEEP_MS).toBeLessThanOrEqual(TRICK_PAUSE_MS);
});

test("deals before the table goes live and gives each prediction its stamp", () => {
  const game = gameFixture([[1], [11]]);
  const { shown, send } = watch(game);

  send();
  bid(game, "p0", 0, 100);
  send();

  expect(shown).toEqual(["1:bidding:deal:stale"]);
  vi.advanceTimersByTime(dealMs(view(game, "p0")) - 1);
  expect(shown).toHaveLength(1);
  vi.advanceTimersByTime(1);
  expect(shown.slice(1)).toEqual(["1:bidding:table:stale"]);
  vi.advanceTimersByTime(1);
  expect(shown.slice(2)).toEqual(["1:bidding:table:live"]);
  vi.advanceTimersByTime(BID_MS);
  expect(shown).toHaveLength(3);
});

test("shows the result, then blots the page before the next deal", () => {
  seedRandom(7);
  const game = gameFixture([[1], [11], [21]]);
  bid(game, "p0", 0, 100);
  bid(game, "p1", 1, 100);
  bid(game, "p2", 1, 100);
  for (const id of game.order)
    play(game, id, game.players.find((p) => p.id === id)!.hand[0], undefined, 100);
  const { shown, send } = watch(game);

  send();
  tick(game, game.deadline);
  send();
  deal(game, 200);
  send();

  expect(shown).toEqual(["1:trick:table:live"]);
  vi.advanceTimersByTime(0);
  expect(shown.slice(1)).toEqual(["1:results:results:stale"]);
  vi.advanceTimersByTime(1);
  expect(shown.slice(2)).toEqual(["1:results:clear:stale"]);
  vi.advanceTimersByTime(CLEAR_MS);
  expect(shown.slice(3)).toEqual(["2:bidding:deal:stale"]);
  vi.advanceTimersByTime(dealMs(view(game, "p0")));
  expect(shown.slice(4)).toEqual(["2:bidding:table:live"]);
});

test("holds the last result before the winner moment", () => {
  const game = gameFixture([[1], [11]]);
  for (const player of game.players) player.lives = 1;
  bid(game, "p0", 0, 100);
  bid(game, "p1", 0, 100);
  play(game, "p0", 1, undefined, 100);
  play(game, "p1", 11, undefined, 100);
  const { shown, send } = watch(game);

  send();
  tick(game, game.deadline);
  send();

  vi.advanceTimersByTime(0);
  expect(shown.slice(1)).toEqual(["1:finished:results:stale"]);
  vi.advanceTimersByTime(RESULT_MS);
  expect(shown.slice(2)).toEqual(["1:finished:table:live"]);
  expect(RESULT_MS).toBeLessThanOrEqual(ROUND_PAUSE_MS);
});
