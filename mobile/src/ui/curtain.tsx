import { Canvas, Path, usePathValue } from "@shopify/react-native-skia";
import { StyleSheet } from "react-native";
import type { SharedValue } from "react-native-reanimated";
import { ink, seatColors } from "../theme";

const POINTS = 12;
export const CLOSE_MS = 300;
export const MOUNT_MS = 120;
export const OPEN_MS = 420;

export function Curtain({
  open,
  width,
  height,
}: {
  open: SharedValue<number>;
  width: number;
  height: number;
}) {
  const reach = Math.hypot(width, height) * 0.68;
  const star = (shape: Parameters<Parameters<typeof usePathValue>[0]>[0], scale: number) => {
    "worklet";
    const turn = (1 - scale) * 1.6;
    for (let index = 0; index < POINTS * 2; index++) {
      const angle = turn + (index * Math.PI) / POINTS;
      const radius = scale * reach * (index % 2 ? 0.8 : 1);
      const x = width / 2 + Math.cos(angle) * radius;
      const y = height / 2 + Math.sin(angle) * radius;
      if (index) shape.lineTo(x, y);
      else shape.moveTo(x, y);
    }
    shape.close();
  };
  const veil = usePathValue((shape) => {
    "worklet";
    shape.addRect({ x: -4, y: -4, width: width + 8, height: height + 8 });
    star(shape, open.value);
  });
  const edge = usePathValue((shape) => {
    "worklet";
    star(shape, open.value);
  });
  return (
    <Canvas style={StyleSheet.absoluteFill}>
      <Path path={veil} fillType="evenOdd" color={ink} />
      <Path path={edge} style="stroke" strokeWidth={10} strokeJoin="round" color={seatColors[0]} />
    </Canvas>
  );
}
