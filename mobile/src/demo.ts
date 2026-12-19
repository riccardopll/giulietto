import { getRandomValues, randomUUID } from "expo-crypto";
import { advancePreview } from "../../src/client/preview/games";
import { avatars } from "../../src/shared/avatars";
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
  strength,
  view,
  type Game,
  type GameView,
} from "../../src/shared/game";

globalThis.crypto ??= { getRandomValues, randomUUID } as Crypto;

const NAMES = ["Romeo", "Giulietta", "Mercuzio", "Tebaldo"];
const LATENCY_MS = 140;
function botMs() {
  return 800 + Math.random() * 400;
}

function nearest(options: number[], target: number) {
  return options.reduce((best, option) =>
    Math.abs(option - target) < Math.abs(best - target) ? option : best,
  );
}

const bot: Bot = (game) => {
  const me = findPlayer(game, game.you)!;
  const others = game.order.length - 1;
  if (game.phase === "bidding") {
    if (me.hand[0] === null) {
      const rivals = game.players.flatMap((player) => player.hand).filter((card) => card !== null);
      return { action: "bid", bid: nearest(game.legalBids, Math.max(...rivals) > 26 ? 0 : 1) };
    }
    const expected = (me.hand as number[]).reduce(
      (sum, card) => sum + (card === 31 ? 1 : ((card - 1) / 39) ** others),
      0,
    );
    return {
      action: "bid",
      bid: nearest(game.legalBids, Math.round(expected + Math.random() * 0.5)),
    };
  }
  const hand = me.hand as number[];
  const need = (me.bid ?? 0) - me.taken;
  const best = Math.max(0, ...game.trick.map(strength));
  const last = game.trick.length === others;
  const rank = (card: number) => (card === 31 ? (need > 0 ? 41 : 0) : card);
  const sorted = [...hand].sort((a, b) => rank(a) - rank(b));
  const winners = sorted.filter((card) => rank(card) > best);
  const losers = sorted.filter((card) => rank(card) < best);
  let card: number;
  if (Math.random() < 0.12) card = hand[Math.floor(Math.random() * hand.length)];
  else if (need > 0) card = winners.length ? (last ? winners[0] : winners.at(-1)!) : sorted[0];
  else card = losers.length ? losers.at(-1)! : last ? sorted.at(-1)! : sorted[0];
  return { action: "play", card, ...(card === 31 ? { mode: need > 0 ? "high" : "low" } : {}) };
};

export function createDemo(emit: (game: GameView) => void) {
  const you = "demo-0";
  let game: Game;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function send() {
    clearTimeout(timer);
    emit(view(game, you));
    if (game.phase === "finished") return;
    const waiting =
      (game.phase === "bidding" || game.phase === "playing") &&
      game.order[game.turn] === you &&
      !autoPlays(game);
    if (waiting) return;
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
            : botMs(),
    );
  }

  function act(move: (game: Game) => void) {
    const yours =
      (game.phase === "bidding" || game.phase === "playing") && game.order[game.turn] === you;
    if (!yours) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      const next = structuredClone(game);
      try {
        move(next);
      } catch {
        return;
      }
      next.revision++;
      game = next;
      send();
    }, LATENCY_MS);
  }

  return {
    start() {
      const players = NAMES.map((name, index) => ({
        ...makePlayer(`demo-${index}`, name, Date.now()),
        avatar: avatars[index],
      }));
      game = makeGame("DEMO", players[0], false);
      game.players = players;
      deal(game, Date.now());
      game.revision = 1;
      send();
    },
    bid(prediction: number) {
      act((next) => bid(next, you, prediction, Date.now()));
    },
    play(card: number, mode?: "high" | "low") {
      act((next) => play(next, you, card, card === 31 ? (mode ?? "high") : undefined, Date.now()));
    },
    stop() {
      clearTimeout(timer);
    },
  };
}
