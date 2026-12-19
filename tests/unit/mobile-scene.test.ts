import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  BID_MS,
  createSceneQueue,
  dealMs,
  LAND_MS,
  PLAY_MS,
  RESULT_MS,
  SWEEP_MS,
  WON_MS,
} from "../../mobile/src/match/scene";
import { bid, play, ROUND_PAUSE_MS, tick, TRICK_PAUSE_MS, view } from "../../src/shared/game";
import { gameFixture } from "./helpers";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

function record() {
  const game = gameFixture([[1], [11]]);
  const shown: string[] = [];
  const at: number[] = [];
  const queue = createSceneQueue((scene) => {
    at.push(Date.now());
    shown.push(
      `${scene.game.phase}:${scene.game.trick.length}:${scene.stage}:${scene.live ? "live" : "stale"}`,
    );
  });
  const send = () => {
    game.revision++;
    queue.push(view(structuredClone(game), "p0"));
  };
  return { game, shown, at, send };
}

test("plays a burst of snapshots in order and lets each animation finish", () => {
  const { game, shown, at, send } = record();

  send();
  const deal = dealMs(view(game, "p0"));
  bid(game, "p0", 0, 100);
  send();
  bid(game, "p1", 0, 100);
  send();
  play(game, "p0", 1, undefined, 100);
  send();
  play(game, "p1", 11, undefined, 100);
  send();
  tick(game, game.deadline);
  send();

  expect(shown).toEqual(["bidding:0:deal:stale"]);
  vi.runAllTimers();
  expect(shown).toEqual([
    "bidding:0:deal:stale",
    "bidding:0:table:stale",
    "bidding:0:table:stale",
    "playing:0:table:stale",
    "playing:1:table:stale",
    "trick:2:table:stale",
    "trick:2:won:stale",
    "trick:2:sweep:stale",
    "results:2:result:live",
  ]);
  expect(at.slice(1).map((time, index) => time - at[index])).toEqual([
    deal,
    0,
    BID_MS,
    BID_MS,
    PLAY_MS,
    LAND_MS,
    WON_MS,
    SWEEP_MS,
  ]);
});

test("shows the result before the winner when the match ends", () => {
  const { game, shown, send } = record();
  game.players[0].lives = 1;

  send();
  bid(game, "p0", 1, 100);
  send();
  bid(game, "p1", 1, 100);
  send();
  play(game, "p0", 1, undefined, 100);
  send();
  play(game, "p1", 11, undefined, 100);
  send();
  tick(game, game.deadline);
  send();
  vi.runAllTimers();

  expect(shown.slice(-2)).toEqual(["finished:2:result:stale", "finished:2:finale:live"]);
});

test("fits the choreography within the server pauses", () => {
  expect(LAND_MS + WON_MS + SWEEP_MS).toBeLessThanOrEqual(TRICK_PAUSE_MS);
  expect(RESULT_MS).toBeLessThanOrEqual(ROUND_PAUSE_MS);
});
