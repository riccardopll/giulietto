import { matchEvents } from "../../../src/client/match-events";
import type { GameView } from "../../../src/shared/game";

export type Stage = "table" | "won" | "gather" | "sweep";
export type Scene = { game: GameView; stage: Stage; live: boolean };
type Step = { game: GameView; stage: Stage; ms: number };

export const PLAY_MS = 400;
export const LAND_MS = 440;
export const WON_MS = 520;
export const GATHER_MS = 190;
export const SWEEP_MS = 430;

function steps(before: GameView | null, after: GameView): Step[] {
  const events = matchEvents(before, after);
  const played = events.some((event) => event.type === "play");
  if (!events.some((event) => event.type === "trick-won"))
    return [{ game: after, stage: "table", ms: played ? PLAY_MS : 0 }];
  return [
    { game: after, stage: "table", ms: LAND_MS },
    { game: after, stage: "won", ms: WON_MS },
    { game: after, stage: "gather", ms: GATHER_MS },
    { game: after, stage: "sweep", ms: SWEEP_MS },
  ];
}

export function createSceneQueue(show: (scene: Scene) => void) {
  let last: GameView | null = null;
  let waiting: Step[] = [];
  let timer: ReturnType<typeof setTimeout> | null = null;

  function next() {
    timer = null;
    const step = waiting.shift();
    if (!step) return;
    show({ game: step.game, stage: step.stage, live: waiting.length === 0 });
    timer = setTimeout(next, step.ms);
  }

  return {
    push(game: GameView) {
      waiting.push(...steps(last, game));
      last = game;
      if (!timer) next();
    },
    reset() {
      if (timer) clearTimeout(timer);
      timer = null;
      waiting = [];
      last = null;
    },
  };
}
