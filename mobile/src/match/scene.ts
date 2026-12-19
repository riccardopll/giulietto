import { matchEvents } from "../../../src/client/match-events";
import type { GameView } from "../../../src/shared/game";

export type Stage = "clear" | "deal" | "table" | "won" | "gather" | "sweep" | "results";
export type Scene = { game: GameView; stage: Stage; live: boolean };
type Step = { game: GameView; stage: Stage; ms: number };

export const CLEAR_MS = 420;
export const DEAL_GAP_MS = 58;
export const DEAL_FLIGHT_MS = 480;
export const BID_MS = 640;
export const PLAY_MS = 440;
export const LAND_MS = 420;
export const WON_MS = 560;
export const GATHER_MS = 190;
export const SWEEP_MS = 430;
export const RESULT_MS = 4200;

export function dealMs(game: GameView) {
  return 260 + game.order.length * game.count * DEAL_GAP_MS + DEAL_FLIGHT_MS + 320;
}

function steps(before: GameView | null, after: GameView): Step[] {
  const fresh = !before || before.matchId !== after.matchId || before.round !== after.round;
  if (fresh && after.phase === "bidding")
    return [
      ...(before ? [{ game: before, stage: "clear" as const, ms: CLEAR_MS }] : []),
      { game: after, stage: "deal", ms: dealMs(after) },
      { game: after, stage: "table", ms: 0 },
    ];
  const events = matchEvents(before, after);
  if (events.some((event) => event.type === "trick-won"))
    return [
      { game: after, stage: "table", ms: LAND_MS },
      { game: after, stage: "won", ms: WON_MS },
      { game: after, stage: "gather", ms: GATHER_MS },
      { game: after, stage: "sweep", ms: SWEEP_MS },
    ];
  if (after.phase === "finished" && before?.phase !== "finished")
    return [
      { game: after, stage: "results", ms: RESULT_MS },
      { game: after, stage: "table", ms: 0 },
    ];
  if (after.phase === "results") return [{ game: after, stage: "results", ms: 0 }];
  if (events.some((event) => event.type === "prediction"))
    return [{ game: after, stage: "table", ms: BID_MS }];
  if (events.some((event) => event.type === "play"))
    return [{ game: after, stage: "table", ms: PLAY_MS }];
  return [{ game: after, stage: "table", ms: 0 }];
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
