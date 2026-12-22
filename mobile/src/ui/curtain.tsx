import {
  Canvas,
  Image,
  ImageShader,
  Path,
  rect,
  usePathValue,
  type SkImage,
} from "@shopify/react-native-skia";
import { StyleSheet } from "react-native";
import { useDerivedValue, type SharedValue } from "react-native-reanimated";
import { isCalm } from "../clock";
import { seatColors } from "../theme";

const POINTS = 12;
const INNER = 0.8;
export const OPEN_MS = 340;
export const PAINT_MS = 50;

export function Curtain({
  shot,
  open,
  x,
  y,
  width,
  height,
}: {
  shot: SkImage;
  open: SharedValue<number>;
  x: number;
  y: number;
  width: number;
  height: number;
}) {
  const plain = isCalm();
  const fade = useDerivedValue(() => 1 - open.value);
  const corner = Math.hypot(Math.max(x, width - x), Math.max(y, height - y));
  const reach = (corner + 12) / (INNER * Math.cos(Math.PI / POINTS / 2));
  const star = (shape: Parameters<Parameters<typeof usePathValue>[0]>[0], scale: number) => {
    "worklet";
    const turn = (1 - scale) * 1.2;
    for (let index = 0; index < POINTS * 2; index++) {
      const angle = turn + (index * Math.PI) / POINTS;
      const radius = scale * reach * (index % 2 ? INNER : 1);
      const px = x + Math.cos(angle) * radius;
      const py = y + Math.sin(angle) * radius;
      if (index) shape.lineTo(px, py);
      else shape.moveTo(px, py);
    }
    shape.close();
  };
  const veil = usePathValue((shape) => {
    "worklet";
    shape.addRect({ x: 0, y: 0, width, height });
    star(shape, open.value);
  });
  const edge = usePathValue((shape) => {
    "worklet";
    star(shape, open.value);
  });
  if (plain)
    return (
      <Canvas style={StyleSheet.absoluteFill}>
        <Image image={shot} fit="fill" x={0} y={0} width={width} height={height} opacity={fade} />
      </Canvas>
    );
  return (
    <Canvas style={StyleSheet.absoluteFill}>
      <Path path={veil} fillType="evenOdd">
        <ImageShader image={shot} fit="fill" rect={rect(0, 0, width, height)} />
      </Path>
      <Path path={edge} style="stroke" strokeWidth={10} strokeJoin="round" color={seatColors[0]} />
    </Canvas>
  );
}
