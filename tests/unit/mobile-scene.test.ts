import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  createSceneQueue,
  dealMs,
  FLIP_MS,
  LAND_MS,
  PLAY_MS,
  resultMs,
  SWEEP_MS,
  WON_MS,
  type Scene,
} from "../../mobile/src/match/scene";
import {
  AUTO_PLAY_MS,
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

function table(game: Game, viewer = "p0") {
  const scenes: Scene[] = [];
  const queue = createSceneQueue((scene) => scenes.push(scene));
  const send = () => {
    game.revision++;
    queue.push(view(structuredClone(game), viewer));
  };
  const shown = () =>
    scenes.map(
      (scene) => `${scene.game.trick.length}:${scene.stage}:${scene.live ? "live" : "stale"}`,
    );
  return { scenes, send, shown };
}

test("plays a burst of snapshots in order and lets each animation finish", () => {
  const game = gameFixture([
    [1, 2],
    [11, 12],
  ]);
  for (const id of game.order) bid(game, id, 0, 100);
  const { send, shown } = table(game);

  send();
  play(game, "p0", 1, undefined, 100);
  send();
  play(game, "p1", 11, undefined, 100);
  send();
  tick(game, game.deadline);
  send();

  expect(shown()).toEqual(["0:table:live"]);
  vi.advanceTimersByTime(0);
  expect(shown().slice(1)).toEqual(["1:table:stale"]);
  vi.advanceTimersByTime(PLAY_MS - 1);
  expect(shown()).toHaveLength(2);
  vi.advanceTimersByTime(1);
  expect(shown().slice(2)).toEqual(["2:table:stale"]);
  vi.advanceTimersByTime(LAND_MS + WON_MS + SWEEP_MS - 1);
  expect(shown().slice(3)).toEqual(["2:won:stale", "2:sweep:stale"]);
  vi.advanceTimersByTime(1);
  expect(shown().slice(5)).toEqual(["0:table:live"]);
});

test("stays within the server pacing", () => {
  expect(LAND_MS + WON_MS + SWEEP_MS).toBeLessThanOrEqual(TRICK_PAUSE_MS);
  expect(PLAY_MS).toBeLessThanOrEqual(AUTO_PLAY_MS);
  const game = gameFixture([[1], [11], [21], [31]]);
  for (const id of game.order) bid(game, id, 0, 100);
  for (const [index, id] of game.order.entries())
    play(game, id, game.players[index].hand[0], "high", 100);
  tick(game, game.deadline);
  expect(game.phase).toBe("results");
  expect(resultMs(view(game, "p0"))).toBeLessThanOrEqual(ROUND_PAUSE_MS);
});

test("deals a new round before anything else, then flips the hand", () => {
  const game = gameFixture([
    [1, 2],
    [11, 12],
  ]);
  const { scenes, send, shown } = table(game);

  send();
  bid(game, "p0", 0, 100);
  send();

  expect(shown()).toEqual(["0:deal:stale"]);
  vi.advanceTimersByTime(dealMs(scenes[0].game));
  expect(shown().slice(1)).toEqual(["0:table:stale"]);
  vi.advanceTimersByTime(FLIP_MS);
  expect(shown().slice(2)).toEqual(["0:table:live"]);
  expect(scenes[2].game.players[0].bid).toBe(0);
});

test("keeps one element per card from the hand to the winner", () => {
  const game = gameFixture([
    [1, 2],
    [11, 12],
  ]);
  for (const id of game.order) bid(game, id, 0, 100);
  const { scenes, send } = table(game);
  const at = (scene: Scene) => scene.cards.map((card) => `${card.owner}:${card.face}:${card.at}`);

  send();
  const keys = scenes[0].cards.map((card) => card.key);
  expect(at(scenes[0])).toEqual(["p0:1:hand", "p0:2:hand", "p1:null:hand", "p1:null:hand"]);

  play(game, "p0", 2, undefined, 100);
  send();
  play(game, "p1", 11, undefined, 100);
  send();
  tick(game, game.deadline);
  send();
  vi.runAllTimers();

  const end = scenes.at(-1)!;
  expect(end.cards.map((card) => card.key)).toEqual(keys);
  expect(at(end)).toEqual(["p0:1:hand", "p0:2:gone", "p1:null:hand", "p1:11:gone"]);
  expect(end.cards.filter((card) => card.at === "gone").map((card) => card.to)).toEqual([
    "p1",
    "p1",
  ]);
});
