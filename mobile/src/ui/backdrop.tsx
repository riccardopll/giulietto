import { Canvas, LinearGradient, Rect, vec } from "@shopify/react-native-skia";
import { memo } from "react";
import { StyleSheet } from "react-native";
import { Sky } from "../match/backdrop";
import { fade, ink } from "../theme";

export const MenuBackdrop = memo(function MenuBackdrop({
  width,
  height,
}: {
  width: number;
  height: number;
}) {
  return (
    <Canvas opaque style={StyleSheet.absoluteFill} pointerEvents="none">
      <Sky width={width} height={height} />
      <Rect x={0} y={height * 0.62} width={width} height={height * 0.38}>
        <LinearGradient
          start={vec(0, height * 0.62)}
          end={vec(0, height)}
          colors={[fade(ink, 0), fade(ink, 0.7)]}
        />
      </Rect>
    </Canvas>
  );
});
