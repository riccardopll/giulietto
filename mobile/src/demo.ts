import { randomUUID } from "expo-crypto";
import type { Feel } from "./match/tuning";
import { deal, findPlayer, makeGame, makePlayer, TRICK_PAUSE_MS } from "../../src/shared/game";

const NAMES = ["Romeo", "Giulietta", "Mercuzio", "Tebaldo", "Benvolio", "Paride"];

export const DEMO_YOU = "demo-0";
export const DEFAULT_PLAYERS = 4;
export type DemoOptions = {
  round?: number;
  lives?: number;
  players?: number;
  spectators?: number;
  offline?: boolean;
  tie?: boolean;
  lastLife?: boolean;
  feel?: Feel;
};

export function demoGame(options: DemoOptions) {
  const now = Date.now();
  const count = Math.max(2, Math.min(NAMES.length, options.players ?? DEFAULT_PLAYERS));
  const seats = NAMES.slice(0, count).map((name, index) =>
    makePlayer(`demo-${index}`, name, now, index),
  );
  const round = 6 + Math.max(1, Math.min(6, options.round ?? 1));
  const first = (seats.length + 1 - ((round - 1) % seats.length)) % seats.length;
  const game = makeGame("DEMO", seats[0], false);
  game.startingLives = options.lives ?? game.startingLives;
  game.players = [...seats.slice(first), ...seats.slice(0, first)];
  for (const player of game.players) player.lives = game.startingLives;
  if (options.lastLife) findPlayer(game, DEMO_YOU)!.lives = 1;
  game.matchId = randomUUID();
  game.startedAt = now;
  game.round = round - 1;
  deal(game, now);
  if (options.tie) {
    game.phase = "trick";
    game.deadline = now + TRICK_PAUSE_MS;
    game.lastWinner = game.order[0];
    game.players.forEach((player, index) => {
      player.hand = [];
      player.lives = Math.min(game.startingLives, 1 + (index % 2));
      player.bid = player.lives;
      player.taken = 0;
    });
  }
  return game;
}
