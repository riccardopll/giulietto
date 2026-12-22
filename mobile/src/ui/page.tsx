import { Canvas, LinearGradient, Rect, vec } from "@shopify/react-native-skia";
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { useAnimatedScrollHandler, type SharedValue } from "react-native-reanimated";
import type { Metrics } from "./metrics";
import { barSpace, RISE } from "./tab-bar";
import { Txt } from "./text";

const PIN = RISE + 2;
const FADE = ["rgba(21,10,61,0.96)", "rgba(21,10,61,0.8)", "rgba(21,10,61,0)"];

function Edge({ width, height, foot }: { width: number; height: number; foot?: boolean }) {
  return (
    <Canvas
      style={[styles.edge, { height }, foot ? styles.foot : styles.head]}
      pointerEvents="none"
    >
      <Rect x={0} y={0} width={width} height={height}>
        <LinearGradient
          start={vec(0, foot ? height : 0)}
          end={vec(0, foot ? 0 : height)}
          colors={FADE}
          positions={[0, 0.5, 1]}
        />
      </Rect>
    </Canvas>
  );
}

export function pinLine(m: Metrics) {
  return m.height - barSpace(m) - PIN;
}

export function Page({
  m,
  title,
  left,
  right,
  scroll,
  children,
}: {
  m: Metrics;
  title: string;
  left?: ReactNode;
  right?: ReactNode;
  scroll?: SharedValue<number>;
  children: ReactNode;
}) {
  const onScroll = useAnimatedScrollHandler((event) => scroll?.set(event.contentOffset.y));
  return (
    <View style={styles.page}>
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={1}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: m.left,
          paddingTop: m.top + 12 * m.s,
          paddingBottom: barSpace(m) + RISE + 6 * m.s,
          gap: 12 * m.s,
        }}
      >
        <View>
          <Txt size={34 * m.s} center accessibilityRole="header" style={styles.title}>
            {title}
          </Txt>
          <View style={[styles.corner, styles.left]}>{left}</View>
          <View style={[styles.corner, styles.right]}>{right}</View>
        </View>
        {children}
      </Animated.ScrollView>
      <Edge width={m.width} height={m.top + 10 * m.s} />
      <Edge width={m.width} height={barSpace(m) + PIN} foot />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  corner: { position: "absolute", top: 0, bottom: 0, justifyContent: "center" },
  left: { left: 0 },
  right: { right: 0 },
  title: {
    textShadowColor: "#120833",
    textShadowOffset: { width: 0, height: 3 },
    textShadowRadius: 0.01,
  },
  edge: { position: "absolute", left: 0, right: 0 },
  head: { top: 0 },
  foot: { bottom: 0 },
});
