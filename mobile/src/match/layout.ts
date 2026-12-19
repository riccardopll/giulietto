import { tableOrder } from "../../../src/client/table-order";
import { findPlayer, type GameView } from "../../../src/shared/game";
import type { Scene } from "./scene";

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
  zone: "hand" | "trick";
};
export type Spawn = Pick<Pose, "x" | "y" | "rot" | "scale" | "face">;
export type Placed = { card: number; pose: Pose; spawn: Spawn };
export type Geometry = ReturnType<typeof geometry>;

const SLOT_ROT = [-3, -9, 4, 8];
const SEAT_ROT = [0, -70, -30, 70];
const HAND_STAGGER_MS = 40;
const SWEEP_STAGGER_MS = 35;

export function geometry(width: number, height: number, top: number, bottom: number) {
  const cardW = Math.min(92, width * 0.235);
  const cardH = cardW * 1.6;
  const handY = height - Math.max(bottom, 12) - 14 - cardH / 2;
  const table = { left: 12, top: top + 52, width: width - 24, height: 0 };
  table.height = handY - cardH / 2 - 24 - table.top;
  const cx = width / 2;
  const cy = table.top + (118 + table.height - 58) / 2;
  const trickScale = 0.83;
  const rx = cardW * 0.6;
  const ry = cardH * 0.31;
  const side = cy - 14;
  return {
    width,
    cardW,
    cardH,
    handY,
    table,
    trickScale,
    deck: { x: cx, y: cy },
    seats: [
      { x: cx, y: table.top + table.height - 30 },
      { x: table.left + 50, y: side },
      { x: cx, y: table.top + 44 },
      { x: table.left + table.width - 50, y: side },
    ],
    slots: [
      { x: cx, y: cy + ry },
      { x: cx - rx, y: cy },
      { x: cx, y: cy - ry },
      { x: cx + rx, y: cy },
    ],
  };
}

export const FAN_DROP = 64;

export function canPlay(scene: Scene) {
  const { game } = scene;
  const hand = findPlayer(game, game.you)?.hand ?? [];
  return (
    scene.live &&
    game.phase === "playing" &&
    game.order[game.turn] === game.you &&
    (hand.length > 1 || game.canChooseAce)
  );
}

export function trickNumber(game: GameView) {
  const done = game.players.reduce((sum, player) => sum + player.taken, 0);
  return Math.min(game.count, done + (game.phase === "trick" ? 0 : 1));
}

export function placeCards(scene: Scene, g: Geometry, pending: number | null): Placed[] {
  const { game, stage } = scene;
  const seats = tableOrder(game).seats;
  const placed: Placed[] = [];
  const hand = (findPlayer(game, game.you)?.hand ?? []).filter((card) => card !== null);
  const mid = (hand.length - 1) / 2;
  const spread = Math.min(g.cardW * 0.7, (g.width - 36 - g.cardW) / Math.max(1, hand.length - 1));
  const ready = canPlay(scene);

  hand.forEach((card, index) => {
    const offset = index - mid;
    const lifted = card === pending;
    placed.push({
      card,
      pose: {
        x: g.width / 2 + offset * spread,
        y: g.handY + offset * offset * 3 - (ready ? 12 : 0) - (lifted ? 30 : 0),
        rot: offset * (lifted ? 2 : 5),
        scale: 1,
        face: true,
        z: lifted ? 60 : 10 + index,
        lift: lifted ? 1 : 0,
        glow: false,
        dim: false,
        gone: false,
        delay: lifted ? 0 : index * HAND_STAGGER_MS,
        zone: "hand",
      },
      spawn: { ...g.deck, rot: -90, scale: 0.45, face: false },
    });
  });

  if (game.phase !== "playing" && game.phase !== "trick") return placed;

  const winner = stage === "table" ? -1 : game.trick.findIndex((p) => p.player === game.lastWinner);
  const winnerSeat = seats.indexOf(game.lastWinner ?? "");
  game.trick.forEach((move, index) => {
    const seat = Math.max(0, seats.indexOf(move.player));
    const jitter = ((move.card * 37) % 7) - 3;
    const won = index === winner;
    const after = (index - winner + game.trick.length) % game.trick.length;
    const pose: Pose = {
      ...g.slots[seat],
      rot: SLOT_ROT[seat] + jitter,
      scale: g.trickScale,
      face: true,
      z: 100 + index,
      lift: 0,
      glow: false,
      dim: false,
      gone: false,
      delay: 0,
      zone: "trick",
    };
    if (winner >= 0) {
      const home = g.slots[Math.max(0, seats.indexOf(game.trick[winner].player))];
      pose.z = won ? 200 : 100 + index;
      pose.glow = won;
      pose.dim = !won;
      pose.lift = won ? 1 : 0;
      pose.scale = g.trickScale * (won ? 1.14 : 0.96);
      if (stage !== "won") {
        pose.x = home.x;
        pose.y = home.y;
        pose.rot = SLOT_ROT[winnerSeat] + (won ? 0 : (after - 2) * 5);
        pose.scale = g.trickScale * (won ? 1.08 : 0.98);
      }
      if (stage === "sweep") {
        pose.x = g.seats[winnerSeat].x;
        pose.y = g.seats[winnerSeat].y;
        pose.rot = SEAT_ROT[winnerSeat];
        pose.scale = 0.2;
        pose.lift = 0;
        pose.gone = true;
        pose.delay = after * SWEEP_STAGGER_MS;
      }
    }
    placed.push({
      card: move.card,
      pose,
      spawn:
        seat === 0
          ? { x: g.width / 2, y: g.handY, rot: 0, scale: 1, face: true }
          : {
              x: g.seats[seat].x,
              y: g.seats[seat].y + FAN_DROP,
              rot: SEAT_ROT[seat],
              scale: 0.16,
              face: false,
            },
    });
  });
  return placed.sort((a, b) => a.card - b.card);
}
