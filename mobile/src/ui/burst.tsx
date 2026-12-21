import { Canvas, Group, Path } from "@shopify/react-native-skia";
import { memo, useMemo } from "react";
import { useDerivedValue } from "react-native-reanimated";
import { clock } from "../clock";
import { ink } from "../theme";

export const Burst = memo(function Burst({
  size,
  color,
  points = 14,
}: {
  size: number;
  color: string;
  points?: number;
}) {
  const reach = size * 0.46;
  const star = useMemo(() => {
    let path = "";
    for (let index = 0; index < points * 2; index++) {
      const angle = (index * Math.PI) / points;
      const radius = reach * (index % 2 ? 0.8 : 1);
      path += `${index ? "L" : "M"}${Math.cos(angle) * radius} ${Math.sin(angle) * radius}`;
    }
    return `${path}Z`;
  }, [points, reach]);
  const rim = size * 0.022;
  const turn = useDerivedValue(() => [
    { translateX: size / 2 },
    { translateY: size / 2 },
    { rotate: clock.value * 0.18 },
  ]);
  const drop = useDerivedValue(() => [
    { translateX: size / 2 },
    { translateY: size / 2 + rim * 1.4 },
    { rotate: clock.value * 0.18 },
  ]);
  return (
    <Canvas style={{ width: size, height: size }} pointerEvents="none">
      <Group transform={drop}>
        <Path path={star} color={ink} />
        <Path path={star} style="stroke" strokeWidth={rim * 1.3} strokeJoin="round" color={ink} />
      </Group>
      <Group transform={turn}>
        <Path path={star} color={color} />
        <Path path={star} style="stroke" strokeWidth={rim} strokeJoin="round" color={ink} />
      </Group>
    </Canvas>
  );
});
