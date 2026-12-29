import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";
import { draw } from "./draw.mjs";

const root = new URL("../", import.meta.url);
const assets = new URL("mobile/assets/", root);
const dev = new URL("dev/", assets);
const site = new URL("public/", root);

const stamp = (svg, shapes) =>
  svg.replace(/(<\/g>\s*)?<\/svg>\s*$/, (end) => `${shapes.join("")}${end}`);

function cut(svg, [rim, face, letters]) {
  const tint = (shape, color) => shape.replace(/fill="[^"]*"/, `fill="${color}"`);
  return svg.replace(
    /(<g [^>]*>)([\s\S]*)<\/g>/,
    (_, open, art) => `${open}
      <mask id="around"><path fill="#fff" d="M0 0H1024V1024H0Z" />${tint(rim, "#000")}</mask>
      <mask id="letters">${tint(face, "#fff")}${tint(letters, "#000")}</mask>
      <g mask="url(#around)">${art}</g>
      <g mask="url(#letters)">${tint(face, "#fff")}</g></g>`,
  );
}

async function layer(label) {
  const icon = new URL("giulietto.icon/", dev);
  await cp(new URL("giulietto.icon/", assets), icon, { recursive: true });
  const spec = JSON.parse(await readFile(new URL("icon.json", icon), "utf8"));
  spec.groups.unshift({
    ...spec.groups[1],
    layers: [{ "image-name": "label.svg", name: "label", glass: false }],
  });
  await writeFile(new URL("icon.json", icon), `${JSON.stringify(spec, null, 2)}\n`);
  await writeFile(new URL("Assets/label.svg", icon), label);
}

const [icon, back, front, mono, ios, android] = await Promise.all(
  ["icon", "android-back", "android-front", "android-mono", "label-ios", "label-android"].map(
    (name) => readFile(new URL(`art/${name}.svg`, root), "utf8"),
  ),
);
const shapes = (label) => label.match(/<path[^>]*>/g);
const pictures = [
  ["icon", icon, stamp(icon, shapes(ios))],
  ["android-back", back, back],
  ["android-front", front, stamp(front, shapes(android))],
  ["android-mono", mono, cut(mono, shapes(android))],
];

await rm(dev, { recursive: true, force: true });
await mkdir(dev, { recursive: true });
await layer(ios);
const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, plain, marked] of pictures) {
  await draw(page, plain, new URL(`${name}.png`, assets), 1024, 1024, "image/png");
  await draw(page, marked, new URL(`${name}.png`, dev), 1024, 1024, "image/png");
}
const rounded = icon.replace("<svg", '<svg clip-path="inset(0 round 22%)"');
await draw(page, icon, new URL("apple-touch-icon.png", site), 180, 180, "image/png");
await draw(page, rounded, new URL("favicon.png", site), 96, 96, "image/png");
await browser.close();
