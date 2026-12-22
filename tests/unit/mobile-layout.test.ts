import { expect, test } from "vitest";
import { cardSize, geometry } from "../../mobile/src/match/layout";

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
