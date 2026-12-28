import { expect, test } from "vitest";
import { reaches, stillWanted, trickFor } from "../../mobile/src/match/intent";
import { TUNING } from "../../mobile/src/match/tuning";
import { makeGame, makePlayer, view } from "../../src/shared/game";

test("keeps an early play for a moment, in the same round only", () => {
  const early = { round: "m:1", card: 7, at: 1000 };
  expect(stillWanted(early, "m:1", 1000 + TUNING.earlyPlayMs)).toBe(true);
  expect(stillWanted(early, "m:1", 1001 + TUNING.earlyPlayMs)).toBe(false);
  expect(stillWanted(early, "m:2", 1000)).toBe(false);
  expect(stillWanted(null, "m:1", 1000)).toBe(false);
});

test("a throw reaches the table before the finger does, and a pull back cancels it", () => {
  const line = 600;
  const speed = (100 / TUNING.flickReachMs) * 1000;
  expect(reaches(690, -speed, line, true)).toBe(true);
  expect(reaches(710, -speed, line, true)).toBe(false);
  expect(reaches(690, -speed, line, false)).toBe(false);
  expect(reaches(590, 0, line, true)).toBe(true);
  expect(reaches(590, speed, line, true)).toBe(false);
});

test("tells a wanted trick from one too many", () => {
  const game = makeGame("ROOM", makePlayer("a", "bot_1", 0, 0), false);
  game.players.push(makePlayer("b", "bot_2", 0, 1));
  const [a] = game.players;
  const trick = (bid: number, taken: number, winner: string) => {
    Object.assign(a, { bid, taken });
    game.lastWinner = winner;
    return trickFor(view(game, "a"));
  };
  expect(trick(1, 1, "a")).toBe("wanted");
  expect(trick(1, 2, "a")).toBe("extra");
  expect(trick(0, 1, "a")).toBe("extra");
  expect(trick(1, 2, "b")).toBe("other");
});
