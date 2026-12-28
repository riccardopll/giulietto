import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  BID_MS,
  CATCH_UP_MS,
  createSceneQueue,
  dealMs,
  FIRST_WAIT_MS,
  LAND_MS,
  PLAY_MS,
  RESULT_MS,
  SWEEP_MS,
  WON_MS,
} from "../../mobile/src/match/scene";
import {
  bid,
  findPlayer,
  legalBids,
  play,
  ROUND_PAUSE_MS,
  tick,
  TRICK_PAUSE_MS,
  view,
} from "../../src/shared/game";
import { gameFixture } from "./helpers";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

function record(hands = [[1], [11]]) {
  const game = gameFixture(hands);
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
  const resend = () => queue.push(view(structuredClone(game), "p0"));
  return { game, shown, at, send, resend };
}

test("plays a burst of snapshots in order and lets each animation finish", () => {
  const { game, shown, at, send } = record();

  send();
  const deal = dealMs(view(game, "p0")) + FIRST_WAIT_MS;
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

test("keeps the stage when an emote or the same revision arrives", () => {
  const { game, shown, send, resend } = record();

  send();
  bid(game, "p0", 0, 100);
  send();
  bid(game, "p1", 0, 100);
  send();
  play(game, "p0", 1, undefined, 100);
  send();
  play(game, "p1", 11, undefined, 100);
  send();
  resend();
  game.revision++;
  resend();
  vi.runAllTimers();

  expect(shown.slice(-2)).toEqual(["trick:2:sweep:stale", "trick:2:sweep:live"]);
});

test("jumps to the latest snapshot when it has fallen far behind", () => {
  const { game, shown, send } = record([
    [1, 2, 3],
    [11, 12, 13],
    [21, 22, 23],
  ]);
  const move = () => {
    const id = game.order[game.turn];
    if (game.phase === "bidding") bid(game, id, legalBids(game)[0], 100);
    else if (game.phase === "playing") play(game, id, findPlayer(game, id)!.hand[0], "high", 100);
    else tick(game, game.deadline);
    send();
  };

  send();
  const queued = 3 * BID_MS + 2 * (2 * PLAY_MS + LAND_MS + WON_MS + SWEEP_MS);
  for (let moves = 0; moves < 10; moves++) move();
  move();
  vi.runAllTimers();

  expect(queued).toBeGreaterThan(CATCH_UP_MS);
  expect(shown).toEqual(["bidding:0:deal:stale", "playing:0:table:live"]);
});

test("carries the arrival time of each snapshot to its scenes", () => {
  const game = gameFixture([[1], [11]]);
  const at: number[] = [];
  const queue = createSceneQueue((scene) => at.push(scene.at));
  queue.push(view(structuredClone(game), "p0"), 1000);
  bid(game, "p0", 0, 100);
  game.revision++;
  queue.push(view(structuredClone(game), "p0"), 1400);
  vi.runAllTimers();

  expect(at).toEqual([1000, 1000, 1400]);
});

test("fits the choreography within the server pauses", () => {
  expect(LAND_MS + WON_MS + SWEEP_MS).toBeLessThanOrEqual(TRICK_PAUSE_MS);
  expect(RESULT_MS).toBeLessThanOrEqual(ROUND_PAUSE_MS);
});
