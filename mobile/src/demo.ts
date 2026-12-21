import { getRandomValues, randomUUID } from "expo-crypto";
import { advancePreview } from "../../src/client/preview/games";
import type { Bot } from "../../src/shared/bot";
import {
  AUTO_PLAY_MS,
  ROUND_PAUSE_MS,
  TRICK_PAUSE_MS,
  autoPlays,
  bid,
  deal,
  findPlayer,
  makeGame,
  makePlayer,
  play,
  view,
  type Game,
  type GameView,
} from "../../src/shared/game";

globalThis.crypto ??= { getRandomValues, randomUUID } as Crypto;

const NAMES = ["Romeo", "Giulietta", "Mercuzio", "Tebaldo", "Benvolio", "Paride"];
const LATENCY_MS = 140;

export const DEFAULT_PLAYERS = 4;
export type DemoOptions = { round?: number; lives?: number; players?: number };

const bot: Bot = (game) => {
  const me = findPlayer(game, game.you)!;
  const hand = me.hand.filter((card) => card !== null);
  if (game.phase === "bidding") {
    const hope = Math.round(
      hand.reduce((sum, card) => sum + (card >= 31 ? 1 : card > 22 ? 0.4 : 0), 0),
    );
    return {
      action: "bid",
      bid: game.legalBids.reduce((best, option) =>
        Math.abs(option - hope) < Math.abs(best - hope) ? option : best,
      ),
    };
  }
  const hungry = me.taken < (me.bid ?? 0);
  const sorted = [...hand].sort((a, b) => a - b);
  const card =
    (Math.random() < 0.2
      ? hand[Math.floor(Math.random() * hand.length)]
      : hungry
        ? sorted[sorted.length - 1]
        : sorted[0]) ?? 31;
  return {
    action: "play",
    card,
    ...(card === 31 ? { mode: hungry ? ("high" as const) : ("low" as const) } : {}),
  };
};

export function createDemo(emit: (game: GameView) => void, options: DemoOptions = {}) {
  const you = "demo-0";
  let game: Game;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function mine() {
    return (
      (game.phase === "bidding" || game.phase === "playing") &&
      game.order[game.turn] === you &&
      !autoPlays(game)
    );
  }

  function send() {
    clearTimeout(timer);
    emit(view(game, you));
    if (game.phase === "finished" || mine()) return;
    timer = setTimeout(
      () => {
        game = advancePreview(game, bot);
        send();
      },
      game.phase === "trick"
        ? TRICK_PAUSE_MS
        : game.phase === "results"
          ? ROUND_PAUSE_MS
          : autoPlays(game)
            ? AUTO_PLAY_MS
            : 800 + Math.random() * 400,
    );
  }

  function act(move: (next: Game) => void) {
    if (!mine()) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      game = structuredClone(game);
      move(game);
      game.revision++;
      send();
    }, LATENCY_MS);
  }

  return {
    start() {
      clearTimeout(timer);
      const now = Date.now();
      const count = Math.max(2, Math.min(NAMES.length, options.players ?? DEFAULT_PLAYERS));
      const seats = NAMES.slice(0, count).map((name, index) =>
        makePlayer(`demo-${index}`, name, now),
      );
      const round = 6 + Math.max(1, Math.min(6, options.round ?? 1));
      const first = (seats.length + 1 - ((round - 1) % seats.length)) % seats.length;
      game = makeGame("DEMO", seats[0], false);
      game.startingLives = options.lives ?? game.startingLives;
      game.players = [...seats.slice(first), ...seats.slice(0, first)];
      for (const player of game.players) player.lives = game.startingLives;
      game.matchId = randomUUID();
      game.startedAt = now;
      game.round = round - 1;
      deal(game, now);
      send();
    },
    bid(prediction: number) {
      act((next) => bid(next, you, prediction, Date.now()));
    },
    play(card: number, mode: "high" | "low" = "high") {
      act((next) => play(next, you, card, mode, Date.now()));
    },
    stop() {
      clearTimeout(timer);
    },
  };
}
