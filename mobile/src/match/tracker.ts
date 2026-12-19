import type { GameView } from "../../../src/shared/game";

export type Spot =
  | { zone: "hand"; index: number; size: number }
  | { zone: "trick"; index: number; mode?: "high" | "low" }
  | { zone: "pile"; pile: number; index: number };
export type CardEntity = {
  key: string;
  card: number | null;
  owner: string;
  deal: number;
  spot: Spot;
};
export type Tracked = { round: string; lastWinner: string | null; cards: CardEntity[] };

function roundKey(game: GameView) {
  return `${game.matchId}:${game.round}`;
}

function piles(cards: CardEntity[], owner: string) {
  return new Set(
    cards.flatMap((entity) =>
      entity.owner === owner && entity.spot.zone === "pile" ? [entity.spot.pile] : [],
    ),
  ).size;
}

function fresh(game: GameView): Tracked {
  const round = roundKey(game);
  const cards: CardEntity[] = [];
  const seats = Math.max(1, game.order.length);
  const key = () => `${round}:${cards.length}`;
  const onTable = game.phase === "playing" || game.phase === "trick";
  const scored = game.phase === "results" || game.phase === "finished";
  const complete = game.trick.length === seats && (game.phase === "trick" || scored);
  for (const player of game.players) {
    const position = Math.max(0, game.order.indexOf(player.id));
    player.hand.forEach((card, index) =>
      cards.push({
        key: key(),
        card,
        owner: player.id,
        deal: index * seats + position,
        spot: { zone: "hand", index, size: player.hand.length },
      }),
    );
    const settled = player.taken - (complete && game.lastWinner === player.id ? 1 : 0);
    for (let pile = 0; pile < settled; pile++)
      for (let index = 0; index < seats; index++)
        cards.push({
          key: key(),
          card: null,
          owner: player.id,
          deal: 0,
          spot: { zone: "pile", pile, index },
        });
  }
  if (onTable || scored) {
    const winner = game.lastWinner ?? "";
    const pile = piles(cards, winner);
    game.trick.forEach((move, index) =>
      cards.push({
        key: key(),
        card: move.card,
        owner: scored ? winner : move.player,
        deal: 0,
        spot: scored ? { zone: "pile", pile, index } : { zone: "trick", index, mode: move.mode },
      }),
    );
  }
  return { round, lastWinner: game.lastWinner, cards };
}

export function track(previous: Tracked | null, game: GameView): Tracked {
  const round = roundKey(game);
  if (!previous || previous.round !== round) return fresh(game);
  const cards = previous.cards.map((entity) => ({ ...entity }));
  const onTable = game.phase === "playing" || game.phase === "trick";
  const inTrick = new Set(onTable ? game.trick.map((move) => move.card) : []);
  const leaving = cards.filter(
    (entity) => entity.spot.zone === "trick" && !(entity.card !== null && inTrick.has(entity.card)),
  );
  if (leaving.length) {
    const owner = previous.lastWinner ?? game.lastWinner ?? leaving[0].owner;
    const pile = piles(cards, owner);
    for (const entity of leaving) {
      entity.owner = owner;
      entity.spot = { zone: "pile", pile, index: (entity.spot as { index: number }).index };
    }
  }
  if (onTable)
    for (const [index, move] of game.trick.entries()) {
      let entity = cards.find((item) => item.spot.zone === "trick" && item.card === move.card);
      if (!entity) {
        const hand = cards.filter(
          (item) => item.spot.zone === "hand" && item.owner === move.player,
        );
        const hidden = hand.filter((item) => item.card === null);
        entity =
          hand.find((item) => item.card === move.card) ?? hidden[move.card % (hidden.length || 1)];
        if (!entity) return fresh(game);
        entity.card = move.card;
      }
      entity.spot = { zone: "trick", index, mode: move.mode };
    }
  for (const player of game.players) {
    const pool = cards
      .filter((entity) => entity.spot.zone === "hand" && entity.owner === player.id)
      .sort((a, b) => (a.spot as { index: number }).index - (b.spot as { index: number }).index);
    if (pool.length !== player.hand.length) return fresh(game);
    player.hand.forEach((card, index) => {
      const at = Math.max(
        0,
        pool.findIndex((entity) => entity.card === card),
      );
      const [entity] = pool.splice(at, 1);
      entity.card = card;
      entity.spot = { zone: "hand", index, size: player.hand.length };
    });
  }
  return { round, lastWinner: game.lastWinner, cards };
}
