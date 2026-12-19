import { matchEvents } from "../../../src/client/match-events";
import type { GameView } from "../../../src/shared/game";

export type Stage = "deal" | "table" | "won" | "sweep" | "result" | "end";
export type CardState = {
  key: string;
  owner: string;
  face: number | null;
  mode?: "high" | "low";
  at: "hand" | "trick" | "gone";
  index: number;
  of: number;
  to?: string;
};
export type Scene = {
  game: GameView;
  stage: Stage;
  live: boolean;
  cards: CardState[];
  lives: Record<string, number>;
};
type Step = Omit<Scene, "live"> & { ms: number };

export const DEAL_HOLD_MS = 260;
export const DEAL_CARD_MS = 62;
export const DEAL_FLIGHT_MS = 480;
export const FLIP_MS = 420;
export const BID_MS = 640;
export const OWN_BID_MS = 880;
export const PLAY_MS = 470;
export const LAND_MS = 470;
export const WON_MS = 600;
export const SWEEP_MS = 520;
export const REVEAL_MS = 780;
export const RESULT_LEAD_MS = 500;

export function dealMs(game: GameView) {
  return DEAL_HOLD_MS + game.order.length * game.count * DEAL_CARD_MS + DEAL_FLIGHT_MS;
}

export function resultMs(game: GameView) {
  return RESULT_LEAD_MS + game.results.length * REVEAL_MS + 300;
}

function context(game: GameView) {
  return `${game.matchId}:${game.round}`;
}

function inTrick(game: GameView) {
  return game.phase === "playing" || game.phase === "trick";
}

function lay(game: GameView): CardState[] {
  const prefix = context(game);
  return game.players.flatMap((player) => [
    ...player.hand.map((face, index): CardState => ({
      key: `${prefix}:${player.id}:${index}`,
      owner: player.id,
      face,
      at: "hand",
      index,
      of: player.hand.length,
    })),
    ...(inTrick(game) ? game.trick : [])
      .filter((move) => move.player === player.id)
      .map((move): CardState => ({
        key: `${prefix}:${player.id}:t${move.card}`,
        owner: player.id,
        face: move.card,
        mode: move.mode,
        at: "trick",
        index: game.trick.indexOf(move),
        of: 0,
      })),
  ]);
}

export function track(cards: CardState[], game: GameView): CardState[] {
  const live = inTrick(game);
  const next = cards.map((card) => ({ ...card }));
  for (const card of next) {
    if (card.at !== "trick" || (live && game.trick.some((move) => move.card === card.face)))
      continue;
    card.at = "gone";
    card.to = game.lastWinner ?? card.owner;
  }
  if (live)
    for (const [index, move] of game.trick.entries()) {
      const held = next.filter((card) => card.owner === move.player && card.at === "hand");
      const hidden = held.filter((card) => card.face === null);
      const card =
        next.find((entry) => entry.owner === move.player && entry.face === move.card) ??
        hidden[hidden.length >> 1];
      if (!card || card.at === "gone") return lay(game);
      card.face = move.card;
      card.mode = move.mode;
      card.at = "trick";
      card.index = index;
    }
  for (const player of game.players) {
    const held = next.filter((card) => card.owner === player.id && card.at === "hand");
    if (held.length !== player.hand.length) return lay(game);
    for (const [index, card] of held.entries()) {
      card.index = index;
      card.of = held.length;
      card.face ??= player.hand[index];
    }
  }
  return next;
}

export function createSceneQueue(show: (scene: Scene) => void) {
  let last: Step | null = null;
  let waiting: Step[] = [];
  let timer: ReturnType<typeof setTimeout> | null = null;

  function plan(game: GameView): Step[] {
    const before = last?.game ?? null;
    const fresh = !before || context(before) !== context(game);
    const cards = fresh ? lay(game) : track(last!.cards, game);
    const lives = fresh
      ? Object.fromEntries(game.players.map((player) => [player.id, player.lives]))
      : last!.lives;
    const step = (stage: Stage, ms: number): Step => ({ game, stage, ms, cards, lives });
    if (game.phase === "results" || game.phase === "finished") {
      const shown = before?.phase === game.phase && !fresh;
      const steps = shown ? [] : [step("result", resultMs(game))];
      return game.phase === "finished" ? [...steps, step("end", 0)] : steps;
    }
    if (fresh) {
      const dealt = game.phase === "bidding" && game.players.every((player) => player.bid === null);
      return dealt ? [step("deal", dealMs(game)), step("table", FLIP_MS)] : [step("table", 0)];
    }
    const events = matchEvents(before, game);
    const bid = events.find((event) => event.type === "prediction");
    if (bid) return [step("table", bid.player === game.you ? OWN_BID_MS : BID_MS)];
    if (events.some((event) => event.type === "trick-won"))
      return [step("table", LAND_MS), step("won", WON_MS), step("sweep", SWEEP_MS)];
    return [step("table", events.some((event) => event.type === "play") ? PLAY_MS : 0)];
  }

  function next() {
    timer = null;
    const step = waiting.shift();
    if (!step) return;
    const { ms, ...scene } = step;
    show({ ...scene, live: waiting.length === 0 });
    timer = setTimeout(next, ms);
  }

  return {
    push(game: GameView) {
      const steps = plan(game);
      if (!steps.length) return;
      last = steps.at(-1)!;
      waiting.push(...steps);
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
