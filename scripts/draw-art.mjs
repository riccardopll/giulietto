import { mkdir, readFile, rm } from "node:fs/promises";
import { chromium } from "@playwright/test";
import { draw } from "./draw.mjs";

const ALL = Array.from({ length: 40 }, (_, index) => index + 1);
const WHEEL = [31, 10, 28, 37, 19, 1, 40, 14, 18, 29, 11, 30, 8, 39, 21, 20, 7, 38, 9, 22];
const root = new URL("../", import.meta.url);
const wheel = new URL("mobile/assets/wheel/", root);

await rm(wheel, { recursive: true, force: true });
await mkdir(wheel, { recursive: true });
const browser = await chromium.launch();

async function drawCards(cards, width, folder) {
  const page = await browser.newPage();
  for (const card of cards)
    await draw(
      page,
      await readFile(new URL(`art/cards/${card}.svg`, root)),
      new URL(`${folder}/${card}.webp`, root),
      width,
      width * 1.6,
      "image/webp",
    );
}

await Promise.all([
  drawCards(ALL, 440, "public/cards/neapolitan"),
  drawCards(WHEEL, 570, "mobile/assets/wheel"),
]);
await browser.close();
await import("./draw-icons.mjs");
await import("./draw-phrases.mjs");
