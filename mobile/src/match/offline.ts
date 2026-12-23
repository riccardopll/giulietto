import {
  AUTO_PLAY_MS,
  ROUND_PAUSE_MS,
  TRICK_PAUSE_MS,
  autoPlays,
  bid,
  play,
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
  roundPause = ROUND_PAUSE_MS,
}: {
  you: string;
  advance: (game: Game) => Game;
  emit: (game: GameView) => void;
  hold?: (game: GameView) => boolean;
  roundPause?: number;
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
    if (game.phase === "results") return roundPause;
    return autoPlays(game) ? AUTO_PLAY_MS : 800 + Math.random() * 400;
  }

  function wait(ms: number) {
    clearTimeout(timer);
    if (game.phase === "finished" || mine() || hold(view(game, you))) return;
    timer = setTimeout(() => {
      game = advance(game);
      send();
    }, ms);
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
      wait(RESUME_MS);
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
