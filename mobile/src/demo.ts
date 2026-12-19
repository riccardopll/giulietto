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
  view,
  type Game,
  type GameView,
} from "../../src/shared/game";

globalThis.crypto ??= { getRandomValues, randomUUID } as Crypto;

const NAMES = ["Romeo", "Giulietta", "Mercuzio", "Tebaldo"];
const LATENCY_MS = 120;

export type DemoOptions = { round?: number; lives?: number; auto?: boolean };

function botMs() {
  return 800 + Math.random() * 400;
}

const bot: Bot = (game) => {
  const me = findPlayer(game, game.you)!;
  const hand = me.hand.filter((card): card is number => card !== null);
  if (game.phase === "bidding") {
    const strong = hand.length ? hand.filter((card) => card >= 29).length : Math.random() < 0.4;
    const want = Number(strong);
    return {
      action: "bid",
      bid: game.legalBids.reduce((best, option) =>
        Math.abs(option - want) < Math.abs(best - want) ? option : best,
      ),
    };
  }
  const need = (me.bid ?? 0) - me.taken;
  if (!hand.length) return { action: "play", card: 31, mode: need > 0 ? "high" : "low" };
  const table = Math.max(0, ...game.trick.map((move) => (move.card === 31 ? 0 : move.card)));
  const sorted = [...hand].sort((a, b) => a - b);
  const winning = sorted.find((card) => card > table && card !== 31);
  const losing = sorted.filter((card) => card < table).at(-1);
  const card = need > 0 ? (winning ?? sorted[0]) : (losing ?? sorted[0]);
  return { action: "play", card, ...(card === 31 ? { mode: need > 0 ? "high" : "low" } : {}) };
};

function giveAce(game: Game, id: string) {
  const hand = findPlayer(game, id)!.hand;
  if (hand.includes(31)) return;
  const holder = game.players.find((player) => player.hand.includes(31));
  const swapped = hand[hand.length - 1];
  if (holder) {
    holder.hand[holder.hand.indexOf(31)] = swapped;
    holder.hand.sort((a, b) => a - b);
  }
  hand[hand.length - 1] = 31;
  hand.sort((a, b) => a - b);
}

export function createDemo(emit: (game: GameView) => void, options: DemoOptions = {}) {
  const you = "demo-0";
  let game: Game;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function later(ms: number, change: () => void) {
    clearTimeout(timer);
    timer = setTimeout(() => {
      change();
      send();
    }, ms);
  }

  function send() {
    emit(view(game, you));
    const advance = () => {
      game = advancePreview(game, bot);
    };
    if (game.phase === "trick") return later(TRICK_PAUSE_MS, advance);
    if (game.phase === "results") return later(ROUND_PAUSE_MS, advance);
    if (game.phase !== "bidding" && game.phase !== "playing") return;
    if (autoPlays(game)) return later(AUTO_PLAY_MS, advance);
    if (game.order[game.turn] === you && !options.auto) return;
    later(botMs(), advance);
  }

  function act(change: (next: Game) => void) {
    later(LATENCY_MS, () => {
      const next = structuredClone(game);
      change(next);
      next.revision++;
      game = next;
    });
  }

  return {
    start() {
      const players = NAMES.map((name, index) => ({
        ...makePlayer(`demo-${index}`, name, Date.now()),
        avatar: avatars[index],
      }));
      game = makeGame("DEMO", players[0], false);
      game.players = players;
      if (options.lives) game.startingLives = options.lives;
      deal(game, Date.now());
      if (options.round) {
        game.round = options.round - 1;
        deal(game, Date.now());
      }
      giveAce(game, you);
      send();
    },
    bid(prediction: number) {
      if (game.phase !== "bidding" || game.order[game.turn] !== you) return;
      act((next) => bid(next, you, prediction, Date.now()));
    },
    play(card: number, mode?: "high" | "low") {
      if (game.phase !== "playing" || game.order[game.turn] !== you) return;
      act((next) => play(next, you, card, mode, Date.now()));
    },
    stop() {
      clearTimeout(timer);
    },
  };
}
