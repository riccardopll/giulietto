import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";

const QUALITY = 0.8;
const ALL = Array.from({ length: 40 }, (_, index) => index + 1);
const WHEEL = [31, 10, 28, 37, 19, 1, 40, 14, 18, 29, 11, 30, 8, 39, 21, 20, 7, 38, 9, 22];
const root = new URL("../", import.meta.url);
const wheel = new URL("mobile/assets/wheel/", root);

await rm(wheel, { recursive: true, force: true });
await mkdir(wheel, { recursive: true });
const browser = await chromium.launch();

async function draw(page, source, target, width, height, type) {
  const svg = await readFile(new URL(source, root), "base64");
  const image = await page.evaluate(
    async ([svg, width, height, type, quality]) => {
      const image = new Image();
      image.src = `data:image/svg+xml;base64,${svg}`;
      await image.decode();
      const canvas = Object.assign(document.createElement("canvas"), { width, height });
      const context = canvas.getContext("2d");
      context.imageSmoothingQuality = "high";
      context.drawImage(image, 0, 0, width, height);
      return canvas.toDataURL(type, quality).split(",")[1];
    },
    [svg, width, height, type, QUALITY],
  );
  await writeFile(new URL(target, root), Buffer.from(image, "base64"));
}

async function drawCards(cards, width, folder) {
  const page = await browser.newPage();
  for (const card of cards)
    await draw(
      page,
      `art/cards/${card}.svg`,
      `${folder}/${card}.webp`,
      width,
      width * 1.6,
      "image/webp",
    );
}

async function drawPicture(name, width, height = width) {
  const page = await browser.newPage();
  await draw(page, `art/${name}.svg`, `mobile/assets/${name}.png`, width, height, "image/png");
}

await Promise.all([
  drawCards(ALL, 440, "public/cards/neapolitan"),
  drawCards(WHEEL, 570, "mobile/assets/wheel"),
  drawPicture("icon", 1024),
  drawPicture("launch", 402, 874),
  drawPicture("android-back", 1024),
  drawPicture("android-front", 1024),
  drawPicture("android-mono", 1024),
]);
await browser.close();
