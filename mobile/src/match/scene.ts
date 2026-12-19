import { matchEvents } from "../../../src/client/match-events";
import type { GameView } from "../../../src/shared/game";
import { track, type CardEntity, type Tracked } from "./tracker";

export type Stage =
  | "set"
  | "deal"
  | "table"
  | "won"
  | "gather"
  | "sweep"
  | "tally"
  | "clear"
  | "finale";
export type Scene = { game: GameView; stage: Stage; live: boolean; cards: CardEntity[] };
type Step = Omit<Scene, "live"> & { ms: number };

export const SET_MS = 1000;
export const DECK_MS = 340;
export const DEAL_STAGGER_MS = 50;
export const DEAL_FLIGHT_MS = 460;
export const BID_MS = 480;
export const PLAY_MS = 440;
export const LAND_MS = 440;
export const WON_MS = 540;
export const GATHER_MS = 200;
export const SWEEP_MS = 420;
export const TALLY_MS = 5600;
export const CLEAR_MS = 800;
export const LAST_TALLY_MS = 3400;

export function dealMs(cards: number) {
  return DECK_MS + Math.max(0, cards - 1) * DEAL_STAGGER_MS + DEAL_FLIGHT_MS;
}

function steps(before: GameView | null, after: GameView, cards: CardEntity[]): Step[] {
  const step = (stage: Stage, ms: number): Step => ({ game: after, stage, ms, cards });
  const fresh = !before || before.matchId !== after.matchId;
  if (after.phase === "bidding" && (fresh || before.round !== after.round))
    return [
      ...(fresh ? [step("set", SET_MS)] : []),
      step("deal", dealMs(cards.length)),
      step("table", 0),
    ];
  if (after.phase === "results")
    return before?.phase === "results"
      ? [step("clear", 0)]
      : [step("tally", TALLY_MS), step("clear", CLEAR_MS)];
  if (after.phase === "finished")
    return before?.phase === "finished"
      ? [step("finale", 0)]
      : [step("tally", LAST_TALLY_MS), step("finale", 0)];
  const events = matchEvents(before, after);
  if (events.some((event) => event.type === "trick-won"))
    return [
      step("table", LAND_MS),
      step("won", WON_MS),
      step("gather", GATHER_MS),
      step("sweep", SWEEP_MS),
    ];
  if (events.some((event) => event.type === "play")) return [step("table", PLAY_MS)];
  if (events.some((event) => event.type === "prediction")) return [step("table", BID_MS)];
  return [step("table", 0)];
}

export function createSceneQueue(show: (scene: Scene) => void) {
  let last: GameView | null = null;
  let tracked: Tracked | null = null;
  let waiting: Step[] = [];
  let timer: ReturnType<typeof setTimeout> | null = null;

  function next() {
    timer = null;
    const step = waiting.shift();
    if (!step) return;
    show({ game: step.game, stage: step.stage, cards: step.cards, live: waiting.length === 0 });
    timer = setTimeout(next, step.ms);
  }

  return {
    push(game: GameView) {
      tracked = track(tracked, game);
      waiting.push(...steps(last, game, tracked.cards));
      last = game;
      if (!timer) next();
    },
    reset() {
      if (timer) clearTimeout(timer);
      timer = null;
      waiting = [];
      last = null;
      tracked = null;
    },
  };
}
