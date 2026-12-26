import { advancePreview } from "../../../src/client/preview/games";
import type { Bot } from "../../../src/shared/bot";
import {
  findPlayer,
  makeGame,
  makePlayer,
  MAX_TURN_SECONDS,
  type Game,
  type GameView,
} from "../../../src/shared/game";

export const YOU = "you";
const COACH = "coach";
const ROUND = 4;
const FREE_ROUND = 5;
const BLIND_ROUND = 6;
const DEALS: Record<number, [string, number[]][]> = {
  [ROUND]: [
    [COACH, [5, 23, 37]],
    [YOU, [7, 29, 31]],
  ],
  [FREE_ROUND]: [
    [YOU, [3, 38]],
    [COACH, [17, 25]],
  ],
  [BLIND_ROUND]: [
    [YOU, [25]],
    [COACH, [4]],
  ],
};
const INTRO = ["hello", "goal", "trick", "deck", "suits", "predict", "start"] as const;

export type Lesson = {
  step:
    | (typeof INTRO)[number]
    | "look"
    | "legend"
    | "bid"
    | "beat"
    | "special"
    | "ace"
    | "kept"
    | "lost"
    | "next"
    | "last"
    | "blind"
    | "end";
  waits?: boolean;
  bid?: number;
  card?: number;
};

export function lessonGame(name: string, coach: string, now: number): Game {
  const you = makePlayer(YOU, name, now, 0);
  const game = makeGame("LESSON", you, false);
  game.players.push({ ...makePlayer(COACH, coach, now, 3), bot: true });
  game.matchId = "lesson";
  game.startedAt = now;
  game.round = ROUND - 1;
  game.turnSeconds = MAX_TURN_SECONDS;
  game.order = game.players.map((player) => player.id);
  game.phase = "results";
  game.deadline = now;
  return game;
}

function script(game: GameView): ReturnType<Bot> {
  if (game.phase === "bidding") return { action: "bid", bid: 1 };
  const asked = lessonFor(game, Infinity)?.card;
  return { action: "play", card: asked ?? findPlayer(game, game.you)!.hand[0]!, mode: "low" };
}

export function advanceLesson(game: Game, bot: Bot) {
  const next = advancePreview(game, game.round === ROUND ? script : bot);
  const deal = DEALS[next.round];
  if (!deal || next.round === game.round) return next;
  next.order = deal.map(([id]) => id);
  for (const [id, hand] of deal) findPlayer(next, id)!.hand = [...hand];
  return next;
}

export function lessonFor(game: GameView, read: number): Lesson | null {
  const mine = game.order[game.turn] === YOU;
  const after = read - INTRO.length;
  if (game.round < ROUND) return after < 0 ? { step: INTRO[read], waits: true } : null;
  if (game.round === BLIND_ROUND) {
    if (game.phase === "bidding" && mine) return { step: "blind" };
    return game.phase === "results" && after === 6 ? { step: "end", waits: true } : null;
  }
  if (game.round === FREE_ROUND)
    return game.phase === "results" && after === 5 ? { step: "last", waits: true } : null;
  if (game.round > ROUND) return null;
  if (game.phase === "bidding") {
    if (mine) return { step: "bid", bid: 1 };
    return after === 0 ? { step: "look", waits: true } : null;
  }
  if (game.phase === "playing" && mine) {
    if (game.played.length === 1) return { step: "beat", card: 29 };
    if (game.played.length !== 2) return null;
    return after === 2 ? { step: "special", waits: true } : { step: "ace", card: 31 };
  }
  if (game.phase === "playing" && !game.played.length)
    return after === 1 ? { step: "legend", waits: true } : null;
  if (game.phase !== "results" || after > 4) return null;
  if (after === 4) return { step: "next", waits: true };
  const lost = game.results.some((result) => result.id === YOU && result.lost > 0);
  return { step: lost ? "lost" : "kept", waits: true };
}
