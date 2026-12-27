import { tableOrder } from "../../../src/client/table-order";
import { findPlayer, type GameView } from "../../../src/shared/game";
import { DEAL_GAP_MS, DECK_MS, type Scene } from "./scene";

export type Kind = "deal" | "hand" | "play" | "peek" | "won" | "sweep" | "hover";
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
type Placed = {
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

const CARD_WIDTH = 126;
const TABLE_CARD_WIDTH = 64;
const CARD_RATIO = 1.6;
const HAND_REST = 3;
const SLOT_ROT = [-1.5, -3, 2, 3, -2, 2.5];

export function nameTag(u: number) {
  const type = Math.max(11, 12.5 * u);
  return { type, width: type * 5.44, top: 30.6 * u, height: type * 1.8 };
}

function trickSlots(spots: SeatSpot[], u: number, cx: number, high: number, low: number) {
  const gap = 8 * u;
  const width = TABLE_CARD_WIDTH * u;
  const tall = width * CARD_RATIO;
  const inner = (tall + gap) / 2;
  const outer = Math.min(inner + 10 * u, (low - high - tall) / 2);
  const row = (spot: SeatSpot) => (Math.abs(spot.dy) < 0.1 ? 0 : Math.sign(spot.dy));
  return spots.map((spot) => {
    const side = Math.abs(spot.dx) < 0.1 ? 0 : Math.sign(spot.dx);
    const paired = row(spot) !== 0 && !spots.some((s) => row(s) === row(spot) && s.kind !== "side");
    return {
      x: cx + side * (width + gap) * (paired ? 0.5 : 1),
      y: (high + low) / 2 + row(spot) * (side ? inner : outer),
    };
  });
}

export function geometry(
  width: number,
  height: number,
  top: number,
  bottom: number,
  seats: number,
  watcher = false,
  coached = false,
) {
  const u = Math.min(width / 402, height / 874);
  const cx = width / 2;
  const floor = height - Math.max(bottom, 14) + 14;
  const meY = floor - 349 * u;
  const topY = Math.max(top + 88 * u, meY - width * 0.896 - 60 * u);
  const radius = Math.min(width * 0.448, (meY - topY - 20 * u) / 2);
  const cy = (meY + topY) / 2;
  const focus = coached ? cy + 46 * u : cy;
  const edge = 51 * u;
  const apart = (TABLE_CARD_WIDTH * u + nameTag(u).width / 2 + 16 * u) / (radius + 4 * u);
  const spots: SeatSpot[] = Array.from({ length: seats }, (_, index) => {
    const angle = Math.PI / 2 + (index * 2 * Math.PI) / seats;
    const across = Math.cos(angle);
    const upright = Math.abs(across) < 0.3;
    const dx = upright ? across : Math.sign(across) * Math.max(Math.abs(across), apart);
    const dy = Math.sign(Math.sin(angle)) * Math.sqrt(1 - dx * dx);
    const x = Math.max(edge, Math.min(width - edge, cx + dx * (radius + 4 * u)));
    const own = index === 0 && !watcher;
    return {
      x,
      y: upright ? (dy > 0 ? (own ? cy + radius : meY + 44 * u) : topY) : cy + dy * radius,
      dx,
      dy,
      kind: own ? "me" : upright ? "top" : "side",
    };
  });
  return {
    u,
    width,
    height,
    top,
    cx,
    cy,
    focus,
    aceY: coached ? focus : cy - 20 * u,
    radius,
    floor,
    rail: { x: 46 * u, y: floor - 319 * u },
    barY: floor - (watcher ? 200 : 285) * u,
    keysY: floor - 245 * u,
    deck: { x: cx, y: cy },
    seats: spots,
    trickW: TABLE_CARD_WIDTH * u,
    slots: coached
      ? [
          { x: cx + 40 * u, y: focus },
          { x: cx - 40 * u, y: focus },
        ]
      : trickSlots(spots, u, cx, topY + 58 * u, watcher ? meY - 42 * u : cy + radius - 24 * u),
  };
}

export function cardSize(g: Geometry) {
  const width = CARD_WIDTH * g.u;
  return { width, height: width * CARD_RATIO };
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

export function handRise(game: GameView, g: Geometry) {
  return (findPlayer(game, game.you)?.bid ?? null) === null ? 0 : g.keysY - g.barY;
}

function dealDelay(game: GameView, id: string, index: number) {
  return DECK_MS + (index * game.order.length + game.order.indexOf(id)) * DEAL_GAP_MS;
}

export function placeCards(
  scene: Scene,
  g: Geometry,
  touch: Touch,
  picked: number | null,
): Placed[] {
  const { game, stage } = scene;
  const seats = tableOrder(game).seats;
  const watcher = !findPlayer(game, game.you);
  const size = cardSize(g);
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
    rot: SLOT_ROT[seat] + (((card * 37) % 7) - 3) / 3,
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

  const enlarge = (pose: Pose): Pose => ({
    ...pose,
    x: pose.x + (g.cx - pose.x) * 0.6,
    y: pose.y + (g.focus - pose.y) * 0.6,
    rot: pose.rot * 0.3,
    scale: 1 / 1.1,
    z: 350,
    lift: 1,
  });

  const hand = findPlayer(game, game.you)?.hand ?? [];
  const handY = g.floor - HAND_REST * g.u - size.height / 2 - handRise(game, g);
  const away = (card: number | null) =>
    card !== null && (touch.pending?.card === card || (touch.ace && card === 31));
  const fanned = hand.filter((card) => !away(card) && !(touch.out && card === touch.held));
  const fan = (position: number, total: number, open: number) => {
    const reach = (total - 1) / 2;
    const offset = position - reach;
    const room = g.width - 16 * g.u - size.width;
    const even = Math.min(size.width + 6 * g.u, room / Math.max(1, total - 1));
    const wide = open >= 0 && open < total - 1 && even < size.width;
    const spread = wide ? Math.min(even, (room - size.width) / Math.max(1, total - 2)) : even;
    const gap = wide ? size.width - spread : 0;
    const span = (total - 1) * spread + gap;
    const arc = Math.min(5, reach * reach * 1.4) * (reach ? 1 - (offset / reach) ** 2 : 0);
    return {
      x: g.cx - span / 2 + position * spread + (wide && position > open ? gap : 0),
      y: handY - arc * g.u,
      rot: offset * (total > 4 ? 1.6 : 2.4),
    };
  };
  const raised = (cards: (number | null)[]) => (picked === null ? -1 : cards.indexOf(picked));
  hand.forEach((card, index) => {
    const key = card === null ? `h${index}` : `c${card}`;
    const spawn = deck(index * game.order.length);
    if (card !== null && away(card)) {
      const pose: Pose = touch.pending
        ? { ...slot(0, card, game.trick.length), kind: "play" }
        : {
            x: g.cx,
            y: g.aceY,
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
    const lifted = card !== null && card === touch.held;
    const up = card !== null && card === picked;
    const spot =
      lifted && touch.out
        ? fan(index, hand.length, raised(hand))
        : fan(fanned.indexOf(card), fanned.length, raised(fanned));
    placed.push({
      key,
      card,
      seat: 0,
      mine: true,
      pose: {
        ...spot,
        y: spot.y - (up ? 16 * g.u : 0),
        scale: 1,
        face: card !== null,
        z: lifted ? 500 : up ? 10 + hand.length : 10 + index,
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
    if (seat === 0 && !watcher) return;
    const cards = findPlayer(game, id)?.hand ?? [];
    const spot = g.seats[seat];
    cards.forEach((card, index) => {
      if (card === null && !dealing) return;
      const open = card !== null;
      const { x, y } = open ? g.slots[seat] : spot;
      const pose: Pose = {
        x,
        y,
        rot: open ? SLOT_ROT[seat] : 160 + ((index * 53) % 60),
        scale: open ? trickScale : (31 * g.u) / size.width,
        face: open,
        z: 20 + index,
        lift: 0,
        glow: false,
        dim: false,
        gone: !open,
        delay: dealing ? dealDelay(game, id, index) : 0,
        kind: dealing ? "deal" : "hand",
      };
      placed.push({
        key: open ? `c${card}` : `d${seat}:${index}`,
        card,
        seat,
        mine: false,
        pose: open && card === picked ? enlarge(pose) : pose,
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
        pose.scale = (24 * g.u) / size.width;
        pose.lift = 0;
        pose.gone = true;
        pose.delay = after * 45;
      }
    }
    const spot = g.seats[seat];
    const own = seat === 0 && !watcher;
    const peeked = winner < 0 && !own && move.card === picked;
    placed.push({
      key: `c${move.card}`,
      card: move.card,
      seat,
      mine: false,
      mode: move.mode,
      pose: peeked ? { ...enlarge(pose), kind: "peek" } : pose,
      spawn: {
        x: own ? g.cx : spot.x,
        y: own ? handY : spot.y,
        rot: own ? 0 : pose.rot + (spot.dx > 0 ? 200 : -200),
        scale: own ? 1 : (35 * g.u) / size.width,
        face: false,
      },
    });
  });
  return sorted(placed);
}

function sorted(placed: Placed[]) {
  return placed.sort((a, b) => (a.key < b.key ? -1 : 1));
}
