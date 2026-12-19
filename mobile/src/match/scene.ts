import { matchEvents } from "../../../src/client/match-events";
import type { GameView } from "../../../src/shared/game";

export type Stage = "deal" | "table" | "won" | "sweep" | "result" | "finale";
export type Scene = { game: GameView; stage: Stage; live: boolean };
type Step = { game: GameView; stage: Stage; ms: number };

export const DECK_MS = 320;
export const DEAL_GAP_MS = 55;
export const DEAL_FLY_MS = 460;
export const BID_MS = 520;
export const PLAY_MS = 460;
export const LAND_MS = 460;
export const WON_MS = 640;
export const SWEEP_MS = 500;
export const RESULT_MS = 3200;

export function dealMs(game: GameView) {
  return DECK_MS + game.order.length * game.count * DEAL_GAP_MS + DEAL_FLY_MS;
}

function steps(before: GameView | null, after: GameView): Step[] {
  const step = (stage: Stage, ms: number): Step => ({ game: after, stage, ms });
  const fresh = !before || before.matchId !== after.matchId || before.round !== after.round;
  if (after.phase === "bidding" && fresh) return [step("deal", dealMs(after)), step("table", 0)];
  const scored = !fresh && before.phase === "trick";
  if (after.phase === "results") return [step("result", scored ? RESULT_MS : 0)];
  if (after.phase === "finished")
    return scored ? [step("result", RESULT_MS), step("finale", 0)] : [step("finale", 0)];
  const events = matchEvents(before, after);
  if (events.some((event) => event.type === "trick-won"))
    return [step("table", LAND_MS), step("won", WON_MS), step("sweep", SWEEP_MS)];
  if (events.some((event) => event.type === "play")) return [step("table", PLAY_MS)];
  if (events.some((event) => event.type === "prediction")) return [step("table", BID_MS)];
  return [step("table", 0)];
}

export function createSceneQueue(show: (scene: Scene) => void) {
  let last: GameView | null = null;
  let waiting: Step[] = [];
  let timer: ReturnType<typeof setTimeout> | null = null;

  function next() {
    timer = null;
    for (let step = waiting.shift(); step; step = waiting.shift()) {
      show({ game: step.game, stage: step.stage, live: waiting.length === 0 });
      if (step.ms > 0) {
        timer = setTimeout(next, step.ms);
        return;
      }
    }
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
