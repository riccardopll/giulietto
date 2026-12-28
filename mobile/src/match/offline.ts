import { sendEmote, type EmoteId } from "../../../src/shared/emotes";
import {
  AUTO_PLAY_MS,
  ROUND_PAUSE_MS,
  TRICK_PAUSE_MS,
  autoPlays,
  bid,
  play,
  turnMs,
  view,
  type Game,
  type GameView,
} from "../../../src/shared/game";

const LATENCY_MS = 140;
const RESUME_MS = 400;

export function createOffline({
  you,
  advance,
  emit,
  hold = () => false,
}: {
  you: string;
  advance: (game: Game) => Game;
  emit: (game: GameView) => void;
  hold?: (game: GameView) => boolean;
}) {
  let game: Game;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function mine() {
    return (
      (game.phase === "bidding" || game.phase === "playing") &&
      game.order[game.turn] === you &&
      !autoPlays(game)
    );
  }

  function pause() {
    if (game.phase === "trick") return TRICK_PAUSE_MS;
    if (game.phase === "results") return ROUND_PAUSE_MS;
    return autoPlays(game) ? AUTO_PLAY_MS : 800 + Math.random() * 400;
  }

  function wait(ms: number) {
    clearTimeout(timer);
    if (game.phase === "finished" || hold(view(game, you))) return;
    timer = setTimeout(
      () => {
        game = advance(game);
        send();
      },
      mine() ? game.deadline - Date.now() : ms,
    );
  }

  function send() {
    emit(view(game, you));
    wait(pause());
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
    start(next: Game) {
      game = next;
      send();
    },
    resume() {
      if (!mine()) {
        wait(RESUME_MS);
        return;
      }
      game.deadline = Date.now() + turnMs(game);
      send();
    },
    bid(prediction: number) {
      act((next) => bid(next, you, prediction, Date.now()));
    },
    play(card: number, mode: "high" | "low" = "high") {
      act((next) => play(next, you, card, mode, Date.now()));
    },
    emote(id: EmoteId, player = you) {
      try {
        game = structuredClone(game);
        sendEmote(game, player, id, Date.now());
        emit(view(game, you));
      } catch {}
    },
    stop() {
      clearTimeout(timer);
    },
  };
}
