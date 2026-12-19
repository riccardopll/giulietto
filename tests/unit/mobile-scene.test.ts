import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  createSceneQueue,
  GATHER_MS,
  LAND_MS,
  PLAY_MS,
  SWEEP_MS,
  WON_MS,
} from "../../mobile/src/match/scene";
import { bid, play, tick, TRICK_PAUSE_MS, view } from "../../src/shared/game";
import { gameFixture } from "./helpers";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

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
