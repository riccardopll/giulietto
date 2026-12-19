import { tableOrder } from "../../../src/client/table-order";
import { findPlayer, type GameView } from "../../../src/shared/game";
import { DEAL_GAP_MS, type Scene } from "./scene";

export type Zone = "hand" | "seat" | "trick" | "ask";
export type Move = "flow" | "fly" | "pop" | "gather" | "sweep";
export type Pose = {
  x: number;
  y: number;
  rot: number;
  scale: number;
  face: boolean;
  z: number;
  lift: number;
  dim: boolean;
  gone: boolean;
  delay: number;
  zone: Zone;
  move: Move;
};
export type Spawn = { x: number; y: number; rot: number; scale: number; delay: number; z: number };
export type Placed = {
  key: string;
  card: number | null;
  mode?: "high" | "low";
  mine: boolean;
  fidget: boolean;
  pose: Pose;
  spawn: Spawn;
};
export type Local = {
  pending: { card: number; mode?: "high" | "low" } | null;
  held: number | null;
  ask: boolean;
};
export type Geometry = ReturnType<typeof geometry>;
export type SeatSpot = Geometry["seats"][number];

const SLOT_ROT = [-3, -8, 5, 9];
const SWEEP_ROT = [-24, -70, -30, 70];
const HAND_SCALE = [1, 1, 1, 1, 0.94, 0.87, 0.8];

export function geometry(width: number, height: number, top: number, bottom: number) {
  const cx = width / 2;
  const card = { w: 128, h: 205 };
  const frame = { w: 72, h: 90 };
  const radius = Math.min(152, width * 0.378);
  const handBase = height - Math.max(bottom, 16);
  const marksY = handBase - card.h * 0.86 - 44;
  const seatTop = top + 4;
  const cy = (seatTop + frame.h + 58 + marksY - 34) / 2 + 18;
  const sideX = 16 + frame.w / 2 + 6;
  const sideY = seatTop + 84 + frame.h / 2;
  const opponent = (x: number, y: number, dir: number) => ({
    x,
    y,
    dir,
    frame: true,
    stamp: { x: x + dir * (frame.w / 2 + 28), y: y - 20, size: 44 },
    tally: { x: x + dir * (frame.w / 2 + 28), y: y + 25, size: 20 },
    seals: { x, y: y + frame.h / 2 + 45, size: 17 },
    name: { x, y: y + frame.h / 2 + 24 },
    hand: { x, y: y + frame.h / 2 - 9 },
    angle: (Math.atan2(y - cy, x - cx) * 180) / Math.PI,
  });
  return {
    width,
    height,
    cx,
    cy,
    radius,
    card,
    frame,
    handBase,
    trickScale: 0.68,
    seatScale: 0.2,
    deck: { x: cx, y: cy },
    drop: marksY + 40,
    seats: [
      {
        x: cx,
        y: handBase,
        dir: 1,
        frame: false,
        stamp: { x: 62, y: marksY, size: 66 },
        tally: { x: 132, y: marksY + 2, size: 30 },
        seals: { x: width - 76, y: marksY + 2, size: 31 },
        name: { x: cx, y: marksY },
        hand: { x: cx, y: handBase },
        angle: 90,
      },
      opponent(sideX, sideY, 1),
      opponent(cx, seatTop + frame.h / 2, 1),
      opponent(width - sideX, sideY, -1),
    ],
    slots: [
      { x: cx, y: cy + 41 },
      { x: cx - 57, y: cy + 3 },
      { x: cx, y: cy - 43 },
      { x: cx + 57, y: cy - 3 },
    ],
  };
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

export function handScale(count: number) {
  return HAND_SCALE[Math.min(6, count)];
}

function handPose(g: Geometry, index: number, count: number, total: number, ready: boolean): Pose {
  const scale = handScale(total);
  const w = g.card.w * scale;
  const mid = (count - 1) / 2;
  const offset = index - mid;
  const spread = Math.min(w * 0.64, (g.width - 30 - w) / Math.max(1, count - 1));
  return {
    x: g.cx + offset * spread,
    y: g.handBase - g.card.h * scale * 0.4 + offset * offset * 3.4 - (ready ? 14 : 0),
    rot: offset * (count > 4 ? 4.2 : 5),
    scale,
    face: true,
    z: 20 + index,
    lift: 0,
    dim: false,
    gone: false,
    delay: 0,
    zone: "hand",
    move: "flow",
  };
}

function seatPose(g: Geometry, seat: number, index: number, count: number, open: boolean): Pose {
  const spot = g.seats[seat].hand;
  const offset = index - (count - 1) / 2;
  return {
    x: spot.x + offset * 7,
    y: spot.y + offset * offset * 0.6 - (open ? 6 : 0),
    rot: open ? -4 : offset * 8,
    scale: open ? 0.3 : g.seatScale,
    face: open,
    z: 5 + index,
    lift: 0,
    dim: false,
    gone: false,
    delay: 0,
    zone: "seat",
    move: "flow",
  };
}

export function placeCards(scene: Scene, g: Geometry, local: Local): Placed[] {
  const { game, stage } = scene;
  if (game.phase !== "bidding" && game.phase !== "playing" && game.phase !== "trick") return [];
  if (stage === "clear") return [];
  const seats = tableOrder(game).seats;
  const blind = game.count === 1;
  const ready = canPlay(scene);
  const current = game.phase === "playing" || game.phase === "bidding" ? game.order[game.turn] : "";
  const placed: Placed[] = [];
  const trick = game.trick.map((move) => ({ ...move }));
  const pending =
    local.pending && !trick.some((move) => move.player === game.you) ? local.pending : null;
  const won = stage === "won" || stage === "gather" || stage === "sweep";
  const winner = won ? trick.findIndex((move) => move.player === game.lastWinner) : -1;
  const winnerSeat = Math.max(0, seats.indexOf(game.lastWinner ?? ""));
  const dealIndex = (id: string, slot: number) =>
    slot * game.order.length + Math.max(0, game.order.indexOf(id));

  const trickPose = (seat: number, index: number, card: number): Pose => {
    const jitter = ((card * 37) % 7) - 3;
    const pose: Pose = {
      ...g.slots[seat],
      rot: SLOT_ROT[seat] + jitter,
      scale: g.trickScale,
      face: true,
      z: 100 + index,
      lift: 0,
      dim: false,
      gone: false,
      delay: 0,
      zone: "trick",
      move: "fly",
    };
    if (winner < 0) return pose;
    const first = index === winner;
    const after = (index - winner + trick.length) % trick.length;
    const home = g.slots[Math.max(0, seats.indexOf(trick[winner].player))];
    pose.move = "pop";
    pose.z = first ? 200 : 100 + index;
    pose.dim = !first;
    pose.lift = first ? 1 : 0;
    pose.scale = g.trickScale * (first ? 1.12 : 0.97);
    if (stage !== "won") {
      pose.move = "gather";
      pose.x = home.x + (first ? 0 : (after - 2) * 3);
      pose.y = home.y + (first ? 0 : 2);
      pose.rot = SLOT_ROT[winnerSeat] + (first ? 0 : (after - 2) * 6);
      pose.scale = g.trickScale * (first ? 1.06 : 0.98);
    }
    if (stage === "sweep") {
      const to = g.seats[winnerSeat];
      pose.move = "sweep";
      pose.x = to.frame ? to.x : to.tally.x - 16;
      pose.y = to.frame ? to.y + 10 : to.tally.y;
      pose.rot = SWEEP_ROT[winnerSeat];
      pose.scale = 0.2;
      pose.lift = 0;
      pose.gone = true;
      pose.delay = after * 34;
    }
    return pose;
  };

  for (const player of game.players) {
    const seat = seats.indexOf(player.id);
    if (seat < 0) continue;
    const mine = seat === 0;
    const byCard = mine && !blind;
    const plays = (game.played ?? []).filter((move) => move.player === player.id);
    const spawnAt = (slot: number): Spawn => {
      const nth = dealIndex(player.id, slot);
      const under = game.order.length * game.count - 1 - nth;
      return {
        x: g.deck.x - under * 0.12,
        y: g.deck.y - under * 0.42,
        rot: -6 + ((nth * 5) % 4),
        scale: g.trickScale * 0.92,
        delay: 240 + nth * DEAL_GAP_MS,
        z: 900 - nth,
      };
    };
    const hand = player.hand.filter((card) => !pending || !mine || card !== pending.card);
    const asked = (card: number | null) => local.ask && (card === 31 || card === null);
    const shown = hand.filter((card) => !mine || (card !== local.held && !asked(card)));
    hand.forEach((card, index) => {
      const key = byCard ? `c${card}` : `${player.id}:${index}`;
      let pose: Pose;
      if (mine) {
        const at = shown.includes(card) ? shown.indexOf(card) : index;
        pose = handPose(g, Math.max(0, at), Math.max(1, shown.length), game.count, ready);
        if (card === null) pose.face = false;
        if (asked(card)) {
          pose = {
            ...pose,
            x: g.cx,
            y: g.cy + 8,
            rot: 0,
            scale: 0.84,
            z: 300,
            lift: 1,
            zone: "ask",
            move: "fly",
          };
        }
        if (card !== null && card === local.held) pose.z = 400;
      } else {
        pose = seatPose(g, seat, index, hand.length, card !== null);
      }
      placed.push({
        key,
        card,
        mine,
        fidget: stage === "table" && player.id === current && !mine,
        pose,
        spawn: spawnAt(index),
      });
    });

    const entries = trick
      .map((move, index) => ({ move, index }))
      .filter(({ move }) => move.player === player.id);
    if (mine && pending)
      entries.push({ move: { player: player.id, ...pending }, index: trick.length });
    for (const { move, index } of entries) {
      const nth = plays.findIndex((entry) => entry.card === move.card);
      const slot = game.count - 1 - (nth < 0 ? plays.length : nth);
      placed.push({
        key: byCard ? `c${move.card}` : `${player.id}:${slot}`,
        card: move.card,
        mode: move.mode,
        mine,
        fidget: false,
        pose: trickPose(seat, index, move.card),
        spawn: spawnAt(slot),
      });
    }
  }
  return placed.sort((a, b) => (a.key < b.key ? -1 : 1));
}

export function turnAngle(game: GameView, g: Geometry) {
  const order = tableOrder(game);
  const id = order.current ?? (game.phase === "trick" ? game.lastWinner : null);
  const seat = order.seats.indexOf(id ?? "");
  return seat < 0 ? null : g.seats[seat].angle;
}
