import { expect, test } from "vitest";
import { countdown } from "../../mobile/src/match/timer";
import { AUTO_PLAY_MS, ROUND_PAUSE_MS } from "../../src/shared/game";

const turn = { phase: "playing" as const, deadline: 130_000, serverTime: 100_000, turnMs: 30_000 };

test("counts a turn down from when its snapshot arrived, whatever the device clock says", () => {
  expect(countdown(turn, 5000, 5000)).toEqual({ left: 30_000, total: 30_000 });
  expect(countdown(turn, 5000, 12_500)).toEqual({ left: 22_500, total: 30_000 });
  expect(countdown({ ...turn, serverTime: 118_000 }, 5000, 6000)).toEqual({
    left: 11_000,
    total: 30_000,
  });
  expect(countdown(turn, 5000, 90_000).left).toBe(0);
});

test("times the pause between rounds and nothing else", () => {
  const pause = { ...turn, phase: "results" as const, deadline: 100_000 + ROUND_PAUSE_MS };
  expect(countdown(pause, 0, 2000)).toEqual({ left: ROUND_PAUSE_MS - 2000, total: ROUND_PAUSE_MS });
  expect(countdown({ ...turn, phase: "trick" }, 0, 0).total).toBe(0);
  expect(countdown({ ...turn, phase: "finished", deadline: 0 }, 0, 0).total).toBe(0);
  expect(countdown({ ...turn, turnMs: AUTO_PLAY_MS }, 0, 0).total).toBe(0);
});
