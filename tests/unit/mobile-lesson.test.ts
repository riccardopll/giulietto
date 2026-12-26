import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { advanceLesson, lessonFor, lessonGame, YOU } from "../../mobile/src/match/lesson";
import { createOffline } from "../../mobile/src/match/offline";
import type { Bot } from "../../src/shared/bot";
import type { GameView } from "../../src/shared/game";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

const simple: Bot = (game) =>
  game.phase === "bidding"
    ? { action: "bid", bid: game.legalBids[0] }
    : {
        action: "play",
        card: game.players.find((player) => player.id === game.you)!.hand[0] ?? 31,
        mode: "low",
      };

function lesson(mode: "high" | "low", bid: number) {
  let game!: GameView;
  let read = 0;
  const steps: string[] = [];
  const offline = createOffline({
    you: YOU,
    advance: (game) => advanceLesson(game, simple),
    hold: (next) => !!lessonFor(next, read)?.waits,
    emit: (next) => {
      game = next;
    },
  });
  offline.start(lessonGame("You", "bot_1", Date.now()));
  const next = () => {
    const step = lessonFor(game, read);
    if (step) steps.push(step.step);
    if (step?.waits) {
      read++;
      offline.resume();
    } else if (step?.bid !== undefined) offline.bid(step.bid);
    else if (step?.step === "blind") offline.bid(1);
    else if (game.round === 5 && game.phase === "bidding") offline.bid(bid);
    else if (game.round === 5) offline.play(38);
    else if (step?.card) offline.play(step.card, mode);
    vi.advanceTimersByTime(1000);
  };
  while (steps.at(-1) !== "end" && game.phase !== "finished") next();
  return { game: () => game, steps, offline };
}

const told = [
  "hello",
  "goal",
  "trick",
  "deck",
  "suits",
  "predict",
  "start",
  "look",
  "bid",
  "legend",
  "beat",
  "special",
  "ace",
];

test("a player who gets every round right wins at the end of the lesson", () => {
  const { game, steps } = lesson("low", 1);
  expect(steps).toEqual([...told, "kept", "next", "last", "blind"]);
  expect(game().winner).toBe(YOU);
});

test("a player who gets the first two rounds wrong still finishes the lesson", () => {
  const { game, steps } = lesson("high", 0);
  expect(steps).toEqual([...told, "lost", "next", "last", "blind", "end"]);
  vi.advanceTimersByTime(1000);
  expect(game().round).toBe(7);
  expect(game().players.map((player) => player.lives)).toEqual([1, 1]);
});

test("the match waits until the player has read the step", () => {
  const seen: GameView[] = [];
  const offline = createOffline({
    you: YOU,
    advance: (game) => advanceLesson(game, simple),
    hold: (game) => !!lessonFor(game, 0)?.waits,
    emit: (game) => seen.push(game),
  });
  offline.start(lessonGame("You", "bot_1", Date.now()));
  vi.advanceTimersByTime(60_000);
  expect(seen).toHaveLength(1);
});

test("a guided turn that runs out plays the move the coach asks for", () => {
  let game!: GameView;
  const offline = createOffline({
    you: YOU,
    advance: (game) => advanceLesson(game, simple),
    emit: (next) => {
      game = next;
    },
  });
  offline.start(lessonGame("You", "bot_1", Date.now()));
  const wait = (step: string) => {
    while (lessonFor(game, Infinity)?.step !== step) vi.advanceTimersByTime(100);
  };
  const mine = () => game.players.find((player) => player.id === YOU)!;
  wait("bid");
  vi.advanceTimersByTime(29_000);
  expect(mine().bid).toBe(null);
  vi.advanceTimersByTime(1000);
  expect(mine().bid).toBe(1);
  wait("beat");
  vi.advanceTimersByTime(30_000);
  expect(game.trick).toContainEqual(expect.objectContaining({ player: YOU, card: 29 }));
  wait("ace");
  vi.advanceTimersByTime(30_000);
  expect(game.trick).toContainEqual(
    expect.objectContaining({ player: YOU, card: 31, mode: "low" }),
  );
  offline.stop();
});
