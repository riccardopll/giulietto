import { getRandomValues, randomUUID } from "expo-crypto";
import { advancePreview } from "../../src/client/preview/games";
import { avatars } from "../../src/shared/avatars";
import type { Bot } from "../../src/shared/bot";
import {
  AUTO_PLAY_MS,
  TRICK_PAUSE_MS,
  autoPlays,
  deal,
  makeGame,
  makePlayer,
  play,
  view,
  type Game,
  type GameView,
} from "../../src/shared/game";

globalThis.crypto ??= { getRandomValues, randomUUID } as Crypto;

const NAMES = ["Romeo", "Giulietta", "Mercuzio", "Tebaldo"];
const BOT_MS = 850;
const LATENCY_MS = 140;

const bot: Bot = (game) => {
  const hand = game.players.find((player) => player.id === game.you)!.hand as number[];
  if (game.phase === "bidding") {
    const strong = hand.filter((card) => card > 31).length;
    return {
      action: "bid",
      bid: game.legalBids.reduce((best, option) =>
        Math.abs(option - strong) < Math.abs(best - strong) ? option : best,
      ),
    };
  }
  const card = hand[Math.floor(Math.random() * hand.length)];
  return { action: "play", card, ...(card === 31 ? { mode: "high" as const } : {}) };
};

export function createDemo(emit: (game: GameView) => void) {
  const you = "demo-0";
  let game: Game;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function send() {
    emit(view(game, you));
    if (game.phase !== "playing" && game.phase !== "trick") return;
    if (game.phase === "playing" && game.order[game.turn] === you && !autoPlays(game)) return;
    timer = setTimeout(
      () => {
        game = advancePreview(game, bot);
        send();
      },
      game.phase === "trick" ? TRICK_PAUSE_MS : autoPlays(game) ? AUTO_PLAY_MS : BOT_MS,
    );
  }

  return {
    start() {
      clearTimeout(timer);
      const players = NAMES.map((name, index) => ({
        ...makePlayer(`demo-${index}`, name, Date.now()),
        avatar: avatars[index],
      }));
      game = makeGame("DEMO", players[0], false);
      game.players = players;
      game.matchId = randomUUID();
      game.round = 1;
      deal(game, Date.now());
      while (game.phase === "bidding") game = advancePreview(game, bot);
      send();
    },
    play(card: number) {
      if (game.phase !== "playing" || game.order[game.turn] !== you) return;
      clearTimeout(timer);
      timer = setTimeout(() => {
        game = structuredClone(game);
        play(game, you, card, "high", Date.now());
        game.revision++;
        send();
      }, LATENCY_MS);
    },
    stop() {
      clearTimeout(timer);
    },
  };
}
