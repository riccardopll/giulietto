import { Canvas, LinearGradient, Rect, vec } from "@shopify/react-native-skia";
import * as Haptics from "expo-haptics";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import { t } from "../strings";
import { colors, fade, ink, seatColors } from "../theme";
import { popIn } from "../ui/motion";
import { Txt } from "../ui/text";
import type { Geometry } from "./layout";
import { MARKS } from "./seat";

const LIT = 24;
const FADE = 26;
const LINE = 16;
const DARK = fade(ink, 0.92);
const CLEAR = fade(ink, 0);

export function Legend({ g, onNext }: { g: Geometry; onNext: () => void }) {
  const { u, width, height } = g;
  const { x, y: middle } = g.rail;
  const { lives, marks, total, go } = t.tutorial.legend;
  const at = (y: number) => (middle + y * u) / height;
  const above = height - middle + LIT * u;
  const below = middle + LIT * u;
  const line = { width: 2.5 * u, height: LINE * u, borderRadius: 2 * u };
  return (
    <Animated.View
      entering={FadeIn.duration(260)}
      exiting={FadeOut.duration(180)}
      style={styles.fill}
    >
      <Canvas style={styles.fill} pointerEvents="none">
        <Rect x={0} y={0} width={width} height={height}>
          <LinearGradient
            start={vec(0, 0)}
            end={vec(0, height)}
            colors={[DARK, DARK, CLEAR, CLEAR, DARK, DARK]}
            positions={[0, at(-LIT - FADE), at(-LIT), at(LIT), at(LIT + FADE), 1]}
          />
        </Rect>
      </Canvas>
      <Pressable
        style={styles.fill}
        onPress={() => {
          Haptics.selectionAsync();
          onNext();
        }}
        accessibilityRole="button"
        accessibilityLabel={`${lives}. ${marks}. ${total}. ${go}`}
      >
        <Animated.View
          entering={popIn(300)}
          style={[styles.label, styles.left, { left: 14 * u, bottom: above, gap: 5 * u }]}
        >
          <Txt size={17 * u}>{lives}</Txt>
          <View style={[styles.line, line, { marginLeft: x - 14 * u }]} />
        </Animated.View>
        <Animated.View
          entering={popIn(900)}
          style={[
            styles.label,
            styles.left,
            { left: 14 * u, width: 230 * u, top: below, gap: 5 * u },
          ]}
        >
          <View style={[styles.line, line, { marginLeft: x + MARKS * u - 6 * u }]} />
          <Txt size={17 * u}>{marks}</Txt>
        </Animated.View>
        <Animated.View
          entering={popIn(1500)}
          style={[
            styles.label,
            styles.right,
            { right: 14 * u, width: 160 * u, bottom: above, gap: 5 * u },
          ]}
        >
          <Txt size={17 * u} style={styles.end}>
            {total}
          </Txt>
          <View style={[styles.line, line, { marginRight: 20 * u }]} />
        </Animated.View>
        <Animated.View
          entering={popIn(2100)}
          style={[styles.label, { left: 0, right: 0, top: g.cy - 12 * u }]}
        >
          <Txt size={20 * u} color={seatColors[0]} caps>
            {go}
          </Txt>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFill },
  label: { position: "absolute", alignItems: "center" },
  left: { alignItems: "flex-start" },
  right: { alignItems: "flex-end" },
  end: { textAlign: "right" },
  line: { backgroundColor: colors.white },
});
