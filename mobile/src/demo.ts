import { getRandomValues, randomUUID } from "expo-crypto";
import { avatars } from "../../src/shared/avatars";
import {
  AUTO_PLAY_MS,
  ROUND_PAUSE_MS,
  TRICK_PAUSE_MS,
  autoPlays,
  bid,
  deal,
  findPlayer,
  legalBids,
  makeGame,
  makePlayer,
  play,
  strength,
  tick,
  view,
  type Game,
  type GameView,
} from "../../src/shared/game";

globalThis.crypto ??= { getRandomValues, randomUUID } as Crypto;

const NAMES = ["Romeo", "Giulietta", "Mercuzio", "Tebaldo"];
const LATENCY_MS = 140;
const SETUP = { round: 0, lives: 3, autopilot: false, ace: false };

const worth = (card: number) => (card === 31 ? 41 : card);

function predict(game: Game, id: string) {
  const hand = findPlayer(game, id)!.hand;
  const guess =
    game.count === 1
      ? Number(Math.random() < 0.4)
      : hand.filter((card) => worth(card) > 31 - game.order.length).length;
  return legalBids(game).reduce((best, option) =>
    Math.abs(option - guess) < Math.abs(best - guess) ? option : best,
  );
}

function choose(game: Game, id: string) {
  const me = findPlayer(game, id)!;
  const hand = [...me.hand].sort((a, b) => worth(a) - worth(b));
  const best = Math.max(0, ...game.trick.map(strength));
  const wants = me.taken < (me.bid ?? 0);
  const last = game.trick.length === game.order.length - 1;
  const winners = hand.filter((card) => worth(card) > best);
  const losers = hand.filter((card) => card !== 31 && card < best);
  const card = wants
    ? winners.length
      ? last
        ? winners[0]
        : winners[winners.length - 1]
      : hand[0]
    : losers.length
      ? losers[losers.length - 1]
      : hand.includes(31)
        ? 31
        : hand[0];
  return { card, mode: wants ? ("high" as const) : ("low" as const) };
}

export function createDemo(emit: (game: GameView) => void) {
  const you = "demo-0";
  let game: Game;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function commit(change: (game: Game, now: number) => void) {
    game = structuredClone(game);
    change(game, Date.now());
    game.revision++;
    send();
  }

  function send() {
    emit(view(game, you));
    clearTimeout(timer);
    if (game.phase === "finished" || game.phase === "lobby") return;
    const acting = game.phase === "bidding" || game.phase === "playing";
    const id = game.order[game.turn];
    if (acting && !autoPlays(game)) {
      if (id === you && !SETUP.autopilot) return;
      timer = setTimeout(
        () =>
          commit((next, now) => {
            if (next.phase === "bidding") bid(next, id, predict(next, id), now);
            else {
              const move = choose(next, id);
              play(next, id, move.card, move.mode, now);
            }
          }),
        800 + Math.random() * 400,
      );
      return;
    }
    timer = setTimeout(
      () => commit((next) => tick(next, next.deadline)),
      game.phase === "trick"
        ? TRICK_PAUSE_MS
        : game.phase === "results"
          ? ROUND_PAUSE_MS
          : AUTO_PLAY_MS,
    );
  }

  function act(change: (game: Game, now: number) => void) {
    clearTimeout(timer);
    timer = setTimeout(() => commit(change), LATENCY_MS);
  }

  return {
    start() {
      clearTimeout(timer);
      const players = NAMES.map((name, index) => ({
        ...makePlayer(`demo-${index}`, name, Date.now()),
        avatar: avatars[index],
      }));
      const revision = game ? game.revision + 1 : 0;
      game = makeGame("DEMO", players[0], false);
      game.players = players;
      game.startingLives = SETUP.lives;
      game.matchId = randomUUID();
      game.startedAt = Date.now();
      for (const player of players) player.lives = SETUP.lives;
      game.round = SETUP.round;
      game.revision = revision;
      deal(game, Date.now());
      if (SETUP.ace) {
        const mine = findPlayer(game, you)!;
        const holder = game.players.find((player) => player.hand.includes(31));
        if (holder !== mine) {
          const swap = mine.hand[0];
          if (holder) holder.hand[holder.hand.indexOf(31)] = swap;
          mine.hand[0] = 31;
          mine.hand.sort((a, b) => a - b);
        }
      }
      send();
    },
    bid(prediction: number) {
      if (game.phase !== "bidding" || game.order[game.turn] !== you) return;
      act((next, now) => bid(next, you, prediction, now));
    },
    play(card: number, mode?: "high" | "low") {
      if (game.phase !== "playing" || game.order[game.turn] !== you) return;
      act((next, now) => play(next, you, card, mode ?? "high", now));
    },
    stop() {
      clearTimeout(timer);
    },
  };
}
