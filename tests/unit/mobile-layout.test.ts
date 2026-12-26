import { expect, test } from "vitest";
import { cardSize, geometry, nameTag } from "../../mobile/src/match/layout";

const PHONES = [
  [320, 568, 20, 0],
  [375, 667, 20, 0],
  [402, 874, 62, 34],
  [440, 956, 62, 34],
];

test.each(PHONES)(
  "played cards never overlap on a %i x %i screen",
  (width, height, top, bottom) => {
    for (let seats = 2; seats <= 6; seats++) {
      const g = geometry(width, height, top, bottom, seats);
      const { height: tall, width: wide } = cardSize(g);
      const trickH = (g.trickW * tall) / wide;
      g.slots.forEach((a, index) => {
        for (const b of g.slots.slice(index + 1)) {
          const clear = Math.max(Math.abs(a.x - b.x) - g.trickW, Math.abs(a.y - b.y) - trickH);
          expect(clear).toBeGreaterThan(0);
        }
      });
    }
  },
);

test.each(PHONES)(
  "played cards never cover a name on a %i x %i screen",
  (width, height, top, bottom) => {
    for (let seats = 2; seats <= 6; seats++) {
      const g = geometry(width, height, top, bottom, seats);
      const { height: tall, width: wide } = cardSize(g);
      const trickH = (g.trickW * tall) / wide;
      const tag = nameTag(g.u);
      for (const slot of g.slots)
        for (const spot of g.seats.slice(1)) {
          const across = Math.abs(slot.x - spot.x) - (g.trickW + tag.width) / 2;
          const middle = spot.y + tag.top + tag.height / 2;
          const down = Math.abs(slot.y - middle) - (trickH + tag.height) / 2;
          expect(Math.max(across, down)).toBeGreaterThanOrEqual(0);
        }
      expect(g.trickW).toBeGreaterThan(40);
    }
  },
);
