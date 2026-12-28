import { writeFile } from "node:fs/promises";

const QUALITY = 0.8;

export async function draw(page, svg, target, width, height, type) {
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
    [Buffer.from(svg).toString("base64"), width, height, type, QUALITY],
  );
  await writeFile(target, Buffer.from(image, "base64"));
}
