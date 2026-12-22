import { matchEvents } from "../../../src/client/match-events";
import type { GameView } from "../../../src/shared/game";

export type Stage = "deal" | "table" | "won" | "sweep" | "result" | "finale";
export type Scene = { game: GameView; stage: Stage; live: boolean; at: number };
type Step = { stage: Stage; ms: number };

export const DECK_MS = 320;
export const CARDS_MS = 300;
export const FIRST_DECK_MS = 100;
export const FIRST_WAIT_MS = CARDS_MS + FIRST_DECK_MS - DECK_MS + 40;
export const DEAL_GAP_MS = 55;
export const DEAL_FLY_MS = 460;
export const BID_MS = 520;
export const PLAY_MS = 460;
export const LAND_MS = 460;
export const WON_MS = 940;
export const SWEEP_MS = 500;
export const RESULT_MS = 3200;
export const CATCH_UP_MS = 6000;

export function dealMs(game: GameView) {
  return DECK_MS + game.order.length * game.count * DEAL_GAP_MS + DEAL_FLY_MS;
}

function rest(game: GameView): Stage {
  return game.phase === "results" ? "result" : game.phase === "finished" ? "finale" : "table";
}

function steps(before: GameView | null, after: GameView, stage: Stage): Step[] {
  const step = (stage: Stage, ms: number): Step => ({ stage, ms });
  const fresh = !before || before.matchId !== after.matchId || before.round !== after.round;
  if (after.phase === "bidding" && fresh)
    return [step("deal", dealMs(after) + (before ? 0 : FIRST_WAIT_MS)), step("table", 0)];
  if (!fresh && before.revision === after.revision && before.phase === after.phase)
    return [step(stage, 0)];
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
  let stage: Stage = "table";
  let waiting: (Step & { game: GameView; at: number })[] = [];
  let timer: ReturnType<typeof setTimeout> | null = null;

  function next() {
    timer = null;
    for (let step = waiting.shift(); step; step = waiting.shift()) {
      show({ game: step.game, stage: step.stage, live: waiting.length === 0, at: step.at });
      if (step.ms > 0) {
        timer = setTimeout(next, step.ms);
        return;
      }
    }
  }

  return {
    push(game: GameView, at = Date.now()) {
      const behind = waiting.reduce((sum, step) => sum + step.ms, 0) > CATCH_UP_MS;
      if (behind) waiting = [];
      const added = behind ? [{ stage: rest(game), ms: 0 }] : steps(last, game, stage);
      waiting.push(...added.map((step) => ({ ...step, game, at })));
      stage = added[added.length - 1].stage;
      last = game;
      if (!timer) next();
    },
    reset() {
      if (timer) clearTimeout(timer);
      timer = null;
      waiting = [];
      last = null;
      stage = "table";
    },
  };
}
