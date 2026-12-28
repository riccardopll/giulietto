import { mkdir, readFile, rm } from "node:fs/promises";
import { chromium } from "@playwright/test";
import { runnerImport } from "vite";
import { draw } from "./draw.mjs";

const WIDTH = 176;
const HEIGHT = 56;
const SCALE = 4;
const TEXT = 15;
const PAD = 10;
const TALL = 29;
const ROUND = 8;
const RIM = 3.5;
const DROP = 3.5;
const POINT = 6.5;
const DEEP = 10;
const NIB = RIM * Math.SQRT2;

const root = new URL("../", import.meta.url);
const load = async (file) => (await runnerImport(new URL(file, root).pathname)).module;
const { colors, ink } = await load("mobile/src/theme.ts");
const { en } = await load("src/client/locales/en.ts");
const { it } = await load("src/client/locales/it.ts");
const { PHRASES } = await load("src/shared/emotes.ts");
const folder = new URL("mobile/assets/phrases/", root);
const font = (
  await readFile(
    new URL(
      "mobile/node_modules/@expo-google-fonts/lilita-one/400Regular/LilitaOne_400Regular.ttf",
      root,
    ),
  )
).toString("base64");

function outline(x, y, wide, side) {
  const right = x + wide;
  const bottom = y + TALL;
  const middle = y + TALL / 2;
  const centre = x + wide / 2;
  const corner = (dx, dy) => `a${ROUND} ${ROUND} 0 0 1 ${dx} ${dy}`;
  return [
    `M${x + ROUND} ${y}H${right - ROUND}${corner(ROUND, ROUND)}`,
    side === "right" && `V${middle - POINT}L${right + POINT} ${middle}L${right} ${middle + POINT}`,
    `V${bottom - ROUND}${corner(-ROUND, ROUND)}`,
    side === "bottom" && `H${centre + DEEP}L${centre} ${bottom + DEEP}L${centre - DEEP} ${bottom}`,
    `H${x + ROUND}${corner(-ROUND, -ROUND)}`,
    side === "left" && `V${middle + POINT}L${x - POINT} ${middle}L${x} ${middle - POINT}`,
    `V${y + ROUND}${corner(ROUND, -ROUND)}Z`,
  ]
    .filter(Boolean)
    .join("");
}

function bubble(text, length, side) {
  const wide = length + PAD * 2;
  if (wide + POINT + NIB + RIM > WIDTH) throw new Error(`"${text}" is too long`);
  const x = { left: POINT + NIB, right: WIDTH - POINT - NIB - wide, bottom: (WIDTH - wide) / 2 }[
    side
  ];
  const y = side === "bottom" ? HEIGHT - DEEP - NIB - TALL : (HEIGHT - TALL) / 2;
  const shape = outline(x, y, wide, side);
  const body = outline(x, y, wide);
  const edge = `fill="${ink}" stroke="${ink}" stroke-width="${RIM * 2}" stroke-linejoin="round"`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH * SCALE}" height="${HEIGHT * SCALE}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
    <style>@font-face { font-family: Lilita; src: url(data:font/ttf;base64,${font}); }</style>
    <path d="${body}" ${edge} transform="translate(0 ${DROP})" />
    <path d="${shape}" ${edge} />
    <path d="${shape}" fill="${colors.paper}" />
    <text x="${x + wide / 2}" y="${y + TALL / 2 + TEXT * 0.35}" fill="${ink}" font-family="Lilita" font-size="${TEXT}" text-anchor="middle">${text}</text>
  </svg>`;
}

await rm(folder, { recursive: true, force: true });
const browser = await chromium.launch();
const page = await browser.newPage();
for (const [language, { emotes }] of Object.entries({ en, it })) {
  await mkdir(new URL(`${language}/`, folder), { recursive: true });
  for (const id of PHRASES) {
    const text = emotes.names[id];
    const length = await page.evaluate(
      async ([text, size, font]) => {
        const face = new FontFace("Lilita", `url(data:font/ttf;base64,${font})`);
        document.fonts.add(await face.load());
        const context = document.createElement("canvas").getContext("2d");
        context.font = `${size}px Lilita`;
        return context.measureText(text).width;
      },
      [text, TEXT, font],
    );
    for (const side of ["left", "right", "bottom"])
      await draw(
        page,
        bubble(text, length, side),
        new URL(`${language}/${id}-${side}.png`, folder),
        WIDTH * SCALE,
        HEIGHT * SCALE,
        "image/png",
      );
  }
}
await browser.close();
