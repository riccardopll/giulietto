import { findPlayer, type GameView } from "../../../src/shared/game";
import { TUNING } from "./tuning";

export type Early = { round: string; card: number; at: number };
export type Trick = "other" | "wanted" | "extra";

export function reaches(y: number, speedY: number, line: number, flick: boolean) {
  "worklet";
  return y + (flick ? (speedY * TUNING.flickReachMs) / 1000 : 0) < line;
}

export function stillWanted(early: Early | null, round: string, now: number) {
  return !!early && early.round === round && now - early.at <= TUNING.earlyPlayMs;
}

export function trickFor(game: GameView): Trick {
  const me = findPlayer(game, game.you);
  if (!me || game.lastWinner !== me.id) return "other";
  return me.bid !== null && me.taken > me.bid ? "extra" : "wanted";
}
