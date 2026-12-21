import { Skia } from "@shopify/react-native-skia";
import { useCallback, useSyncExternalStore } from "react";
import { Image, PixelRatio } from "react-native";
import { cardFaces } from "../assets";
import { CARD_WIDTH } from "./layout";

const WIDTH = Math.round(CARD_WIDTH * Math.min(3, PixelRatio.get()));

const faces = new Map<number, string>();
const listeners = new Set<() => void>();
const queue = Object.keys(cardFaces).map(Number);

async function draw(card: number) {
  const data = await Skia.Data.fromURI(Image.resolveAssetSource(cardFaces[card])!.uri);
  const svg = Skia.SVG.MakeFromData(data)!;
  const scale = WIDTH / svg.width();
  const surface = Skia.Surface.Make(WIDTH, Math.round(svg.height() * scale))!;
  const canvas = surface.getCanvas();
  canvas.scale(scale, scale);
  canvas.drawSvg(svg);
  surface.flush();
  const image = surface.makeImageSnapshot();
  faces.set(card, `data:image/png;base64,${image.encodeToBase64()}`);
  image.dispose();
  surface.dispose();
  svg.dispose();
  data.dispose();
  listeners.forEach((listener) => listener());
}

function next() {
  const card = queue.shift();
  if (card !== undefined) void draw(card).finally(() => setTimeout(next, 0));
}

next();

export function useFace(card: number | null) {
  const subscribe = useCallback(
    (listener: () => void) => {
      const waiting = card === null ? -1 : queue.indexOf(card);
      if (waiting > 0) queue.unshift(...queue.splice(waiting, 1));
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    [card],
  );
  return useSyncExternalStore(subscribe, () => (card === null ? undefined : faces.get(card)));
}
