import { tableOrder } from "../../../src/client/table-order";
import type { GameView } from "../../../src/shared/game";
import { DEAL_STAGGER_MS, type Scene } from "./scene";
import type { CardEntity } from "./tracker";

export type Point = { x: number; y: number };
export type Side = "bottom" | "left" | "top" | "right";
export type Move =
  | "hold"
  | "deal"
  | "flow"
  | "toss"
  | "won"
  | "gather"
  | "sweep"
  | "clear"
  | "raise";
export type Pose = {
  x: number;
  y: number;
  rot: number;
  scale: number;
  face: boolean;
  lift: number;
  dim: number;
  glow: boolean;
  z: number;
  move: Move;
  delay: number;
};
export type Placed = {
  entity: CardEntity;
  pose: Pose;
  mine: boolean;
  mode?: "high" | "low";
};
export type Hold = {
  pending: { key: string; mode?: "high" | "low" } | null;
  lifted: string | null;
  ace: string | null;
};
export type Seat = {
  side: Side;
  portrait: Point & { size: number };
  plate: Point | null;
  coin: Point;
  coinStep: Point;
  fan: Point;
  fanRot: number;
  fanStep: Point;
  fanTurn: number;
  disc: Point & { size: number };
  mark: Point;
  pile: (index: number) => Point;
  entry: Point;
  slot: Point;
  slotRot: number;
};
export type Geometry = ReturnType<typeof geometry>;

export const TABLE_SCALE = 0.68;
export const MINI_SCALE = 0.33;
export const PILE_SCALE = 0.27;
const HAND_SCALE = [1.06, 1.06, 1.06, 1, 0.95, 0.9];
const SIDES: Record<number, Side[]> = {
  2: ["bottom", "top"],
  3: ["bottom", "left", "right"],
  4: ["bottom", "left", "top", "right"],
};

export function geometry(width: number, height: number, top: number, bottom: number) {
  const u = width / 402;
  const cardW = 112 * u;
  const cardH = cardW * 1.6;
  const centre = { x: width / 2, y: top + (height - top - bottom) * 0.4 };
  const cy = centre.y;
  const row = height - bottom - 252 * u;

  const flank = (side: "left" | "right"): Seat => {
    const dir = side === "left" ? 1 : -1;
    const at = (x: number) => (side === "left" ? x * u : width - x * u);
    return {
      side,
      portrait: { x: at(46), y: cy - 51 * u, size: 58 * u },
      plate: { x: at(48), y: cy - 16 * u },
      coin: { x: at(22), y: cy + 13 * u },
      coinStep: { x: 13 * u * dir, y: 0 },
      fan: { x: at(48), y: cy - 123 * u },
      fanRot: 90 * dir,
      fanStep: { x: 0, y: 8 * u },
      fanTurn: 5 * dir,
      disc: { x: at(34), y: cy + 53 * u, size: 42 * u },
      mark: { x: at(80), y: cy + 53 * u },
      pile: (index) => ({
        x: at(22 + 34 * (index % 3)),
        y: cy + (105 + 52 * Math.floor(index / 3)) * u,
      }),
      entry: { x: at(-70), y: cy + 30 * u },
      slot: { x: centre.x - 62 * u * dir, y: cy + 12 * u * dir },
      slotRot: -13 * dir,
    };
  };

  const seats: Record<Side, Seat> = {
    bottom: {
      side: "bottom",
      portrait: { x: 36 * u, y: row, size: 50 * u },
      plate: null,
      coin: { x: 340 * u, y: row },
      coinStep: { x: 13 * u, y: 0 },
      fan: { x: width / 2, y: height },
      fanRot: 0,
      fanStep: { x: 0, y: 0 },
      fanTurn: 0,
      disc: { x: 92 * u, y: row, size: 48 * u },
      mark: { x: 357 * u, y: row - 36 * u },
      pile: (index) => ({ x: (136 + 34 * index) * u, y: row }),
      entry: { x: width / 2, y: height + 90 * u },
      slot: { x: centre.x + 14 * u, y: cy + 58 * u },
      slotRot: 4,
    },
    left: flank("left"),
    right: flank("right"),
    top: {
      side: "top",
      portrait: { x: width / 2, y: top + 40 * u, size: 62 * u },
      plate: { x: width / 2, y: top + 79 * u },
      coin: { x: 258 * u, y: top + 36 * u },
      coinStep: { x: 13 * u, y: 0 },
      fan: { x: 112 * u, y: top + 38 * u },
      fanRot: 180,
      fanStep: { x: 9 * u, y: 0 },
      fanTurn: -6,
      disc: { x: 140 * u, y: top + 119 * u, size: 42 * u },
      mark: { x: 104 * u, y: top + 119 * u },
      pile: (index) => ({ x: (184 + 33 * index) * u, y: top + 119 * u }),
      entry: { x: width / 2, y: -80 * u },
      slot: { x: centre.x - 14 * u, y: cy - 58 * u },
      slotRot: -3,
    },
  };

  return {
    u,
    width,
    height,
    cardW,
    cardH,
    centre,
    row,
    seats,
    deckEntry: { x: width + 90 * u, y: -100 * u },
    handY: (size: number) => height - 22 * u - (cardH * (HAND_SCALE[size - 1] ?? 0.9)) / 2,
  };
}

export function sideOf(game: GameView, id: string): Side {
  const seats = tableOrder(game).seats;
  const sides = SIDES[seats.length] ?? SIDES[4];
  return sides[Math.max(0, seats.indexOf(id)) % sides.length];
}

export function wobble(key: string | number, salt: number) {
  const text = String(key);
  let hash = salt * 7919;
  for (let index = 0; index < text.length; index++)
    hash = (Math.imul(hash, 31) + text.charCodeAt(index)) | 0;
  return (((hash >>> 0) % 2001) - 1000) / 1000;
}

export function handPose(g: Geometry, index: number, size: number, raised: number) {
  const scale = HAND_SCALE[size - 1] ?? 0.9;
  const cardW = g.cardW * scale;
  const spread = Math.min(cardW * 0.8, (g.width - 16 * g.u - cardW) / Math.max(1, size - 1));
  const offset = index - (size - 1) / 2;
  return {
    x: g.width / 2 + offset * spread,
    y: g.handY(size) + offset * offset * (size > 4 ? 2.6 : 4) * g.u - raised,
    rot: offset * (size > 4 ? 3.6 : 5),
    scale,
  };
}

export function chooser(g: Geometry, count: number) {
  const total = count + 1;
  const size = ([74, 74, 74, 72, 66, 62, 59, 56][total] ?? 56) * g.u;
  const radius = 78 * g.u;
  const step = (size * 0.99) / radius;
  const angles = Array.from({ length: total }, (_, index) => (index - (total - 1) / 2) * step);
  const drop = (radius * angles.reduce((sum, angle) => sum + Math.cos(angle), 0)) / total;
  return angles.map((angle, index) => ({
    x: g.centre.x + radius * Math.sin(angle),
    y: g.centre.y - radius * Math.cos(angle) + drop,
    rot: wobble(index, 3) * 14,
    size,
  }));
}

function pilePose(seat: Seat, pile: number, index: number, key: string): Pose {
  const at = seat.pile(pile);
  return {
    x: at.x + index * 0.7 + wobble(key, 1) * 0.8,
    y: at.y - index * 1 + wobble(key, 2) * 0.8,
    rot: wobble(key, 4) * 4,
    scale: PILE_SCALE,
    face: false,
    lift: 0,
    dim: 0,
    glow: false,
    z: 150 + pile * 4 + index,
    move: "sweep",
    delay: index * 24,
  };
}

function slotPose(g: Geometry, seat: Seat, card: number, index: number): Pose {
  return {
    x: seat.slot.x + (((card * 37) % 11) - 5) * g.u,
    y: seat.slot.y + (((card * 53) % 9) - 4) * g.u,
    rot: seat.slotRot + (((card * 29) % 13) - 6),
    scale: TABLE_SCALE,
    face: true,
    lift: 0,
    dim: 0,
    glow: false,
    z: 200 + index,
    move: "toss",
    delay: 0,
  };
}

export function canPlay(scene: Scene) {
  const { game } = scene;
  const hand = game.players.find((player) => player.id === game.you)?.hand ?? [];
  return (
    scene.live &&
    scene.stage === "table" &&
    game.phase === "playing" &&
    game.order[game.turn] === game.you &&
    (hand.length > 1 || game.canChooseAce)
  );
}

export function placeCards(scene: Scene, g: Geometry, hold: Hold): Placed[] {
  const { game, stage, cards } = scene;
  const seatOf = (id: string) => g.seats[sideOf(game, id)];
  const mine = cards.filter(
    (entity) =>
      entity.spot.zone === "hand" && entity.owner === game.you && entity.key !== hold.pending?.key,
  );
  const fanned = mine
    .filter((entity) => entity.key !== hold.lifted && entity.key !== hold.ace)
    .map((entity) => entity.key);
  const raised = canPlay(scene) ? 14 * g.u : game.phase === "bidding" ? 0 : -12 * g.u;
  const winner = game.lastWinner ?? "";
  const winning = cards.find((entity) => entity.spot.zone === "trick" && entity.owner === winner);
  const settled = new Set(
    cards.flatMap((entity) =>
      entity.spot.zone === "pile" && entity.owner === winner ? [entity.spot.pile] : [],
    ),
  ).size;
  const waiting = stage === "set";

  return cards.map((entity): Placed => {
    const { spot } = entity;
    const seat = seatOf(entity.owner);
    const own = entity.owner === game.you;
    if (waiting)
      return {
        entity,
        mine: false,
        pose: {
          ...g.deckEntry,
          rot: 40,
          scale: TABLE_SCALE,
          face: false,
          lift: 0,
          dim: 0,
          glow: false,
          z: 300 + entity.deal,
          move: "hold",
          delay: 0,
        },
      };
    if (spot.zone === "pile") {
      const pose = pilePose(seat, spot.pile, spot.index, entity.key);
      if (stage === "clear" || stage === "finale")
        return {
          entity,
          mine: false,
          pose: {
            ...pose,
            ...g.deckEntry,
            rot: 70,
            move: "clear",
            delay: spot.pile * 30 + (seat.side === "bottom" ? 0 : 90),
          },
        };
      return { entity, mine: false, pose };
    }
    if (spot.zone === "trick" || (own && hold.pending?.key === entity.key)) {
      const index = spot.zone === "trick" ? spot.index : game.trick.length;
      const mode = spot.zone === "trick" ? spot.mode : hold.pending?.mode;
      const pose = slotPose(g, seat, entity.card ?? 0, index);
      if (stage === "table" || !winning || spot.zone !== "trick")
        return { entity, mine: false, mode, pose };
      const won = entity === winning;
      if (stage === "won")
        return {
          entity,
          mine: false,
          mode,
          pose: {
            ...pose,
            scale: TABLE_SCALE * (won ? 1.17 : 0.97),
            lift: won ? 0.85 : 0,
            dim: won ? 0 : 0.45,
            glow: won,
            z: won ? 280 : pose.z,
            move: "won",
          },
        };
      const home = slotPose(g, seatOf(winner), winning.card ?? 0, 0);
      if (stage === "gather")
        return {
          entity,
          mine: false,
          mode,
          pose: {
            ...pose,
            x: home.x + (won ? 0 : wobble(entity.key, 5) * 2),
            y: home.y + (won ? 0 : wobble(entity.key, 6) * 2),
            rot: home.rot + (won ? 0 : wobble(entity.key, 7) * 5),
            scale: TABLE_SCALE * (won ? 1.06 : 1),
            lift: won ? 0.4 : 0,
            dim: won ? 0 : 0.3,
            glow: won,
            z: won ? 280 : pose.z,
            move: "gather",
          },
        };
      return {
        entity,
        mine: false,
        mode,
        pose: pilePose(seatOf(winner), settled, spot.index, entity.key),
      };
    }
    if (!own) {
      const offset = spot.index - (spot.size - 1) / 2;
      const open = entity.card !== null;
      return {
        entity,
        mine: false,
        pose: {
          x: seat.fan.x + seat.fanStep.x * offset,
          y: seat.fan.y + seat.fanStep.y * offset,
          rot: open ? 0 : seat.fanRot + seat.fanTurn * offset,
          scale: open ? 0.5 : MINI_SCALE,
          face: open,
          lift: 0,
          dim: 0,
          glow: false,
          z: 100 + spot.index,
          move: stage === "deal" ? "deal" : "flow",
          delay: stage === "deal" ? entity.deal * DEAL_STAGGER_MS : 0,
        },
      };
    }
    if (stage === "deal") {
      const offset = spot.index - (spot.size - 1) / 2;
      return {
        entity,
        mine: false,
        pose: {
          x: g.width / 2 + offset * 9 * g.u,
          y: g.handY(spot.size) + 8 * g.u,
          rot: offset * 3,
          scale: 0.84,
          face: false,
          lift: 0.5,
          dim: 0,
          glow: false,
          z: 400 + spot.index,
          move: "deal",
          delay: entity.deal * DEAL_STAGGER_MS,
        },
      };
    }
    if (hold.ace === entity.key)
      return {
        entity,
        mine: true,
        pose: {
          x: g.centre.x,
          y: g.centre.y - 8 * g.u,
          rot: 0,
          scale: 0.94,
          face: true,
          lift: 1,
          dim: 0,
          glow: true,
          z: 700,
          move: "raise",
          delay: 0,
        },
      };
    const at = fanned.indexOf(entity.key);
    const pose =
      at < 0 ? handPose(g, spot.index, spot.size, raised) : handPose(g, at, fanned.length, raised);
    return {
      entity,
      mine: true,
      pose: {
        ...pose,
        face: entity.card !== null,
        lift: 1,
        dim: canPlay(scene) || game.phase === "bidding" ? 0 : 0.14,
        glow: false,
        z: 400 + (at < 0 ? spot.index : at),
        move: "flow",
        delay: spot.index * 45,
      },
    };
  });
}
