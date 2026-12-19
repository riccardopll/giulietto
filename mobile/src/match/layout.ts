import { tableOrder } from "../../../src/client/table-order";
import { findPlayer } from "../../../src/shared/game";
import type { Geometry } from "./geometry";
import { DEAL_CARD_MS, DEAL_HOLD_MS, type CardState, type Scene } from "./scene";

export type Move = "deal" | "flow" | "play" | "lift" | "sweep" | "hold" | "none";
export type Pose = {
  x: number;
  y: number;
  rot: number;
  scale: number;
  tilt: number;
  face: boolean;
  z: number;
  lift: number;
  glow: boolean;
  dim: number;
  alpha: number;
  delay: number;
  move: Move;
};
export type Spawn = Pick<Pose, "x" | "y" | "rot" | "scale" | "tilt" | "face">;
export type Placed = { card: CardState; pose: Pose; spawn: Spawn; seat: number };
export type Held = { key: string; how: "tap" | "drop" | "ace" } | null;

const SLOT_ROT = [-3, -13, 4, 12];
const TABLE_SCALE = 0.8;
const PILE_SCALE = 0.3;
const SHOWN_SCALE = 0.5;
const HAND_SCALE = [1, 1, 1, 1, 0.94, 0.86, 0.8];

export function yourTurn(scene: Scene) {
  const { game } = scene;
  return (
    scene.live &&
    scene.stage === "table" &&
    (game.phase === "playing" || game.phase === "bidding") &&
    game.order[game.turn] === game.you
  );
}

export function canPlay(scene: Scene) {
  const { game } = scene;
  const hand = findPlayer(game, game.you)?.hand ?? [];
  return yourTurn(scene) && game.phase === "playing" && (hand.length > 1 || game.canChooseAce);
}

export function seatAnchor(g: Geometry, seat: number) {
  const at = g.seats[seat];
  return seat === 0 ? g.place.plaque : { x: at.x, y: at.y + g.frameH * 0.5 };
}

function jitter(card: CardState, range: number) {
  let hash = 0;
  for (const character of card.key) hash = (Math.imul(hash, 31) + character.charCodeAt(0)) >>> 0;
  return ((hash % 1000) / 1000 - 0.5) * range;
}

export function handScale(count: number) {
  return HAND_SCALE[Math.min(count, 6)];
}

export function placeCards(scene: Scene, g: Geometry, held: Held, out: string | null): Placed[] {
  const { game, stage, cards } = scene;
  const seats = tableOrder(game).seats;
  const dealing = stage === "deal";
  const ready = canPlay(scene) || (yourTurn(scene) && game.phase === "bidding");
  const shaded = game.phase !== "bidding" && !yourTurn(scene);
  const winner = stage === "won" || stage === "sweep" ? game.lastWinner : null;
  const lead = cards.find((card) => card.at === "trick" && card.owner === winner);
  const deck: Spawn = { ...g.deck, rot: 0, scale: PILE_SCALE * g.deck.s, tilt: 1, face: false };

  return cards.map((card): Placed => {
    const seat = Math.max(0, seats.indexOf(card.owner));
    const turn = game.order.indexOf(card.owner);
    const base = { glow: false, dim: 0, alpha: 1, lift: 0, delay: 0 };
    const spawn: Spawn = {
      ...deck,
      y: deck.y - (card.index * game.order.length + turn) * 0.35,
      rot: jitter(card, 5),
    };

    if (card.at === "hand" && seat === 0) {
      const fan = cards.filter(
        (other) => other.owner === card.owner && other.at === "hand" && other.key !== out,
      );
      const count = Math.max(1, fan.length);
      const scale = handScale(card.of);
      const width = g.cardW * scale;
      const spread = Math.min(width * 0.64, (g.width - 26 * g.u - width) / Math.max(1, count - 1));
      const place = fan.indexOf(card);
      const offset = place < 0 ? card.index - (card.of - 1) / 2 : place - (count - 1) / 2;
      const x = g.cx + offset * spread;
      const y = g.height - (g.cardH * scale) / 2 + 4 * g.u + offset * offset * 3.4 * g.u;
      const mine = held?.key === card.key ? held.how : null;
      const pose: Pose = {
        ...base,
        x,
        y: y - (ready ? 26 * g.u : 0),
        rot: offset * (count > 4 ? 4.2 : 5.5),
        scale,
        tilt: 0,
        face: card.face !== null && !dealing,
        z: 300 + card.index,
        dim: shaded ? 0.32 : 0,
        delay: dealing
          ? DEAL_HOLD_MS + (card.index * game.order.length + turn) * DEAL_CARD_MS
          : stage === "table" && game.phase === "bidding"
            ? card.index * 55
            : 0,
        move: dealing ? "deal" : "flow",
      };
      if (mine === "tap")
        Object.assign(pose, {
          y: pose.y - 54 * g.u,
          rot: pose.rot * 0.4,
          lift: 1,
          z: 900,
          move: "lift",
        });
      if (mine === "drop") Object.assign(pose, { lift: 1, z: 900, move: "hold" });
      if (mine === "ace")
        Object.assign(pose, {
          x: g.cx,
          y: g.cy - 4 * g.u,
          rot: 0,
          scale: 1.08,
          lift: 1,
          z: 950,
          dim: 0,
          move: "lift",
        });
      return { card, pose, spawn, seat };
    }

    if (card.at === "hand") {
      const at = g.piles[seat];
      const shown = card.face !== null;
      const scale = (shown ? SHOWN_SCALE : PILE_SCALE) * at.s;
      const offset = card.index - (card.of - 1) / 2;
      return {
        card,
        seat,
        spawn,
        pose: {
          ...base,
          x: at.x + offset * g.cardW * scale * 0.3,
          y: at.y + Math.abs(offset) * 1.2 * g.u,
          rot: offset * 7 + jitter(card, 3),
          scale,
          tilt: 1,
          face: shown && !dealing,
          z: 10 + card.index,
          delay: dealing
            ? DEAL_HOLD_MS + (card.index * game.order.length + turn) * DEAL_CARD_MS
            : 0,
          move: dealing ? "deal" : "flow",
        },
      };
    }

    const slot = g.slots[seat];
    const rest: Pose = {
      ...base,
      x: slot.x,
      y: slot.y,
      rot: SLOT_ROT[seat] + jitter(card, 7),
      scale: TABLE_SCALE * slot.s,
      tilt: 1,
      face: true,
      z: 100 + card.index,
      move: "play",
    };
    const from: Spawn = { ...rest };

    if (card.at === "gone" || (stage === "sweep" && winner)) {
      const to = seats.indexOf(card.to ?? winner ?? card.owner);
      const anchor = seatAnchor(g, Math.max(0, to));
      const order = lead ? (card.index - lead.index + game.order.length) % game.order.length : 0;
      return {
        card,
        seat,
        spawn: from,
        pose: {
          ...rest,
          x: anchor.x + jitter(card, 10),
          y: anchor.y,
          rot: rest.rot + (to === 1 ? -140 : to === 3 ? 140 : 180) + jitter(card, 30),
          scale: 0.2,
          tilt: to === 0 ? 0.7 : 0.25,
          z: 200 + card.index,
          alpha: 0,
          delay: card.at === "gone" ? 0 : order * 36,
          move: card.at === "gone" ? "none" : "sweep",
        },
      };
    }

    if (winner) {
      const won = card.owner === winner;
      const top = g.slots[Math.max(0, seats.indexOf(winner))];
      return {
        card,
        seat,
        spawn: from,
        pose: {
          ...rest,
          x: won ? rest.x : rest.x + (top.x - rest.x) * 0.42,
          y: won ? rest.y : rest.y + (top.y - rest.y) * 0.42,
          delay: won ? 0 : 230,
          scale: rest.scale * (won ? 1.16 : 0.97),
          lift: won ? 1 : 0,
          glow: won,
          dim: won ? 0 : 0.5,
          z: won ? 250 : rest.z,
          move: "lift",
        },
      };
    }
    return { card, pose: rest, spawn: from, seat };
  });
}
