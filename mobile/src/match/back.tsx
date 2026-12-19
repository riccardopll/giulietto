import {
  Circle,
  drawAsImage,
  Fill,
  Group,
  ImageFormat,
  Path,
  RoundedRect,
  Skia,
} from "@shopify/react-native-skia";
import { ink } from "../theme";
import { circle, hatch, path, polar, star } from "./art";

const W = 384;
const H = 615;

function Back() {
  const cx = W / 2;
  const cy = H / 2;
  const field = Skia.RRectXY(Skia.XYWHRect(34, 34, W - 68, H - 68), 14, 14);
  let dots = "";
  for (let row = 0; row * 16 < H; row++)
    for (let col = 0; col * 32 < W + 32; col++)
      dots += circle(col * 32 + (row % 2 ? 16 : 0), row * 16 + 3, 2.3);
  let petals = "";
  for (let i = 0; i < 16; i++) {
    const p = polar(cx, cy, 88, i * 22.5);
    petals += circle(p.x, p.y, 4.4);
  }
  const blue = ink.ultramarine;
  return (
    <Group>
      <Fill color="#f6efdc" />
      <Group clip={field}>
        <Fill color="#e9e2d2" />
        <Path path={hatch(0, 0, W, H, 32)} style="stroke" strokeWidth={4.2} color={blue} />
        <Path path={hatch(0, 0, W, H, 32, -1)} style="stroke" strokeWidth={4.2} color={blue} />
        <Path path={hatch(16, 0, W, H, 32)} style="stroke" strokeWidth={1.2} color={blue} />
        <Path path={hatch(-16, 0, W, H, 32, -1)} style="stroke" strokeWidth={1.2} color={blue} />
        <Path path={path(dots)} color={ink.vermilion} />
        <Circle cx={cx} cy={cy} r={106} color="#f6efdc" />
        <Circle cx={cx} cy={cy} r={104} style="stroke" strokeWidth={7} color={blue} />
        <Circle cx={cx} cy={cy} r={73} style="stroke" strokeWidth={2.4} color={blue} />
        <Path path={path(petals)} color={blue} />
        <Path path={path(star(cx, cy, 68, 8, 0.42))} color={ink.vermilion} />
        <Path path={path(star(cx, cy, 68, 4, 0.2))} color={blue} />
        <Circle cx={cx} cy={cy} r={9} color="#f6efdc" />
        <Circle cx={cx} cy={cy} r={4.5} color={ink.vermilion} />
      </Group>
      <RoundedRect rect={field} style="stroke" strokeWidth={7} color={blue} />
      <RoundedRect
        rect={Skia.RRectXY(Skia.XYWHRect(21, 21, W - 42, H - 42), 20, 20)}
        style="stroke"
        strokeWidth={2.2}
        color={blue}
      />
    </Group>
  );
}

export async function drawBack() {
  const image = await drawAsImage(<Back />, { width: W, height: H });
  return `data:image/png;base64,${image!.encodeToBase64(ImageFormat.PNG, 100)}`;
}
