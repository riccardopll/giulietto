import { Canvas, LinearGradient, Rect, vec } from "@shopify/react-native-skia";
import { memo } from "react";
import { StyleSheet } from "react-native";
import { Sky } from "../match/backdrop";

export const MenuBackdrop = memo(function MenuBackdrop({
  width,
  height,
}: {
  width: number;
  height: number;
}) {
  return (
    <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
      <Sky width={width} height={height} cx={width / 2} cy={height * 0.3} />
      <Rect x={0} y={height * 0.62} width={width} height={height * 0.38}>
        <LinearGradient
          start={vec(0, height * 0.62)}
          end={vec(0, height)}
          colors={["rgba(18,8,51,0)", "rgba(18,8,51,0.7)"]}
        />
      </Rect>
    </Canvas>
  );
});
