import { tableOrder } from "../../../src/client/table-order";
import { findPlayer, type GameView } from "../../../src/shared/game";
import { DEAL_GAP_MS, DECK_MS, type Scene } from "./scene";

export type Kind = "deal" | "hand" | "play" | "won" | "sweep" | "hover";
export type Pose = {
  x: number;
  y: number;
  rot: number;
  scale: number;
  face: boolean;
  z: number;
  lift: number;
  glow: boolean;
  dim: boolean;
  gone: boolean;
  delay: number;
  kind: Kind;
};
export type Spawn = Pick<Pose, "x" | "y" | "rot" | "scale" | "face">;
export type Placed = {
  key: string;
  card: number | null;
  seat: number;
  mine: boolean;
  mode?: "high" | "low";
  pose: Pose;
  spawn: Spawn;
};
export type SeatSpot = {
  x: number;
  y: number;
  dx: number;
  dy: number;
  kind: "me" | "top" | "side";
};
export type Geometry = ReturnType<typeof geometry>;
export type Touch = {
  pending: { card: number; mode?: "high" | "low" } | null;
  ace: boolean;
  held: number | null;
  out: boolean;
};

const HAND_WIDTH = [126, 126, 126, 118, 110, 104];
const SLOT_ROT = [-4, -10, 5, 9, -7, 6];

export function geometry(
  width: number,
  height: number,
  top: number,
  bottom: number,
  seats: number,
) {
  const u = Math.min(width / 402, height / 874);
  const cx = width / 2;
  const floor = height - Math.max(bottom, 14) + 14;
  const handTop = floor - HAND_WIDTH[0] * u * 1.6;
  const buttonY = handTop - 42 * u;
  const meY = buttonY - 80 * u;
  const topY = top + 88 * u;
  const radius = Math.min(width * 0.448, (meY - topY - 20 * u) / 2);
  const cy = (meY + topY) / 2;
  const edge = 44 * u;
  const spots: SeatSpot[] = Array.from({ length: seats }, (_, index) => {
    const angle = Math.PI / 2 + (index * 2 * Math.PI) / seats;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const x = Math.max(edge, Math.min(width - edge, cx + dx * (radius + 4 * u)));
    const upright = Math.abs(dx) < 0.3;
    return {
      x,
      y: upright ? (dy > 0 ? meY : topY) : cy + dy * radius,
      dx,
      dy,
      kind: index === 0 ? "me" : upright ? "top" : "side",
    };
  });
  return {
    u,
    width,
    height,
    cx,
    cy,
    radius,
    floor,
    handTop,
    buttonY,
    trickW: 94 * u,
    deck: { x: cx, y: cy },
    seats: spots,
    slots: spots.map((spot) => ({ x: cx + spot.dx * 63 * u, y: cy + 2 * u + spot.dy * 52 * u })),
  };
}

export function cardSize(g: Geometry, count: number) {
  const width = HAND_WIDTH[Math.max(0, Math.min(5, count - 1))] * g.u;
  return { width, height: width * 1.6 };
}

export function canPlay(scene: Scene) {
  const { game } = scene;
  const hand = findPlayer(game, game.you)?.hand ?? [];
  return (
    scene.live &&
    scene.stage === "table" &&
    game.phase === "playing" &&
    game.order[game.turn] === game.you &&
    (hand.length > 1 || game.canChooseAce)
  );
}

export function canBid(scene: Scene) {
  const { game } = scene;
  return (
    scene.live &&
    scene.stage === "table" &&
    game.phase === "bidding" &&
    game.order[game.turn] === game.you
  );
}

function dealDelay(game: GameView, id: string, index: number) {
  return DECK_MS + (index * game.order.length + game.order.indexOf(id)) * DEAL_GAP_MS;
}

export function placeCards(scene: Scene, g: Geometry, touch: Touch): Placed[] {
  const { game, stage } = scene;
  const seats = tableOrder(game).seats;
  const size = cardSize(g, game.count);
  const trickScale = g.trickW / size.width;
  const dealing = stage === "deal";
  const placed: Placed[] = [];
  const deck = (index: number): Spawn => ({
    x: g.deck.x + ((index * 7) % 5) - 2,
    y: g.deck.y - index * 0.5,
    rot: ((index * 13) % 9) - 4,
    scale: trickScale * 0.92,
    face: false,
  });
  const slot = (seat: number, card: number, index: number): Pose => ({
    ...g.slots[seat],
    rot: SLOT_ROT[seat] + ((card * 37) % 7) - 3,
    scale: trickScale,
    face: true,
    z: 100 + index,
    lift: 0,
    glow: false,
    dim: false,
    gone: false,
    delay: 0,
    kind: "play",
  });

  const hand = findPlayer(game, game.you)?.hand ?? [];
  const grown = cardSize(g, dealing ? game.count : hand.length).width / size.width;
  const handY = g.floor - (size.height * grown) / 2;
  const ready = canPlay(scene) && !touch.pending && !touch.ace;
  const away = (card: number | null) =>
    card !== null && (touch.pending?.card === card || (touch.ace && card === 31));
  const fanned = hand.filter((card) => !away(card) && !(touch.out && card === touch.held));
  const fan = (position: number, total: number) => {
    const offset = position - (total - 1) / 2;
    const spread = Math.min(
      size.width * grown * (total < 3 ? 0.92 : total === 3 ? 0.76 : 0.62),
      (g.width - 56 * g.u - size.width * grown) / Math.max(1, total - 1),
    );
    return {
      x: g.cx + offset * spread,
      y: handY + offset * offset * (total > 4 ? 3.2 : 5) * g.u - (ready ? 16 * g.u : 0),
      rot: offset * (total > 4 ? 4 : 6),
    };
  };
  hand.forEach((card, index) => {
    const key = card === null ? `h${index}` : `c${card}`;
    const spawn = deck(index * game.order.length);
    if (card !== null && away(card)) {
      const pose: Pose = touch.pending
        ? { ...slot(0, card, game.trick.length), kind: "play" }
        : {
            x: g.cx,
            y: g.cy - 20 * g.u,
            rot: -4,
            scale: trickScale * 1.22,
            face: true,
            z: 400,
            lift: 1,
            glow: false,
            dim: false,
            gone: false,
            delay: 0,
            kind: "hover",
          };
      placed.push({ key, card, seat: 0, mine: true, mode: touch.pending?.mode, pose, spawn });
      return;
    }
    const held = card !== null && card === touch.held;
    const spot =
      held && touch.out ? fan(index, hand.length) : fan(fanned.indexOf(card), fanned.length);
    placed.push({
      key,
      card,
      seat: 0,
      mine: true,
      pose: {
        ...spot,
        scale: grown,
        face: card !== null,
        z: held ? 500 : 10 + index,
        lift: 0,
        glow: false,
        dim: false,
        gone: false,
        delay: dealing ? dealDelay(game, game.you, index) : 0,
        kind: dealing ? "deal" : "hand",
      },
      spawn,
    });
  });

  seats.forEach((id, seat) => {
    if (seat === 0) return;
    const cards = findPlayer(game, id)?.hand ?? [];
    const spot = g.seats[seat];
    cards.forEach((card, index) => {
      if (card === null && !dealing) return;
      const open = card !== null;
      placed.push({
        key: open ? `c${card}` : `d${seat}:${index}`,
        card,
        seat,
        mine: false,
        pose: {
          x: open ? spot.x - spot.dx * 76 * g.u : spot.x,
          y: open ? spot.y - spot.dy * 76 * g.u - (spot.kind === "side" ? 62 * g.u : 0) : spot.y,
          rot: open ? SLOT_ROT[seat] : 160 + ((index * 53) % 60),
          scale: open ? trickScale * 0.62 : 0.26,
          face: open,
          z: 20 + index,
          lift: 0,
          glow: false,
          dim: false,
          gone: !open,
          delay: dealing ? dealDelay(game, id, index) : 0,
          kind: dealing ? "deal" : "hand",
        },
        spawn: deck(index * game.order.length + seat),
      });
    });
  });

  if (game.phase !== "playing" && game.phase !== "trick") return sorted(placed);

  const winner =
    stage === "won" || stage === "sweep"
      ? game.trick.findIndex((move) => move.player === game.lastWinner)
      : -1;
  const winnerSeat = Math.max(0, seats.indexOf(game.lastWinner ?? ""));
  game.trick.forEach((move, index) => {
    const seat = Math.max(0, seats.indexOf(move.player));
    const pose = slot(seat, move.card, index);
    if (winner >= 0) {
      const won = index === winner;
      const after = (index - winner + game.trick.length) % game.trick.length;
      pose.kind = "won";
      pose.glow = won;
      pose.dim = !won;
      pose.lift = won ? 1 : 0;
      pose.z = won ? 300 : 100 + index;
      pose.scale = trickScale * (won ? 1.3 : 0.9);
      if (won) {
        pose.x = g.cx + (pose.x - g.cx) * 0.35;
        pose.y = g.cy + (pose.y - g.cy) * 0.35;
        pose.rot = SLOT_ROT[seat] > 0 ? 3 : -3;
      }
      if (stage === "sweep") {
        pose.kind = "sweep";
        pose.x = g.seats[winnerSeat].x;
        pose.y = g.seats[winnerSeat].y;
        pose.rot += won ? 180 : 240 + after * 30;
        pose.scale = 0.2;
        pose.lift = 0;
        pose.gone = true;
        pose.delay = after * 45;
      }
    }
    const spot = g.seats[seat];
    placed.push({
      key: `c${move.card}`,
      card: move.card,
      seat,
      mine: false,
      mode: move.mode,
      pose,
      spawn: {
        x: seat === 0 ? g.cx : spot.x,
        y: seat === 0 ? handY : spot.y,
        rot: seat === 0 ? 0 : pose.rot + (spot.dx > 0 ? 200 : -200),
        scale: seat === 0 ? 1 : 0.3,
        face: false,
      },
    });
  });
  return sorted(placed);
}

function sorted(placed: Placed[]) {
  return placed.sort((a, b) => (a.key < b.key ? -1 : 1));
}
