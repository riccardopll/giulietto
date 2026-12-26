import { AUTO_PLAY_MS, ROUND_PAUSE_MS, type GameView } from "../../../src/shared/game";

type Clock = Pick<GameView, "phase" | "deadline" | "serverTime" | "turnMs">;

export function secondsUntil(end: number) {
  return Math.max(0, Math.ceil((end - Date.now()) / 1000));
}

export function countdown(game: Clock, at: number, now: number) {
  const turn = game.phase === "bidding" || game.phase === "playing";
  const total = turn ? game.turnMs : game.phase === "results" ? ROUND_PAUSE_MS : 0;
  if (!game.deadline || total <= AUTO_PLAY_MS) return { left: 0, total: 0 };
  return {
    left: Math.max(0, Math.min(total, game.deadline - game.serverTime - (now - at))),
    total,
  };
}
