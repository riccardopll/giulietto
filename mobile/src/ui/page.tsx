import { Canvas, LinearGradient, Rect, vec } from "@shopify/react-native-skia";
import type { ReactNode } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import type { Metrics } from "./metrics";
import { barSpace } from "./tab-bar";
import { Txt } from "./text";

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

export function Page({ m, title, children }: { m: Metrics; title: string; children: ReactNode }) {
  return (
    <View style={styles.page}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: m.left,
          paddingTop: m.top + 12 * m.s,
          paddingBottom: barSpace(m) + 18 * m.s,
          gap: 12 * m.s,
        }}
      >
        <Txt size={34 * m.s} accessibilityRole="header" style={styles.title}>
          {title}
        </Txt>
        {children}
      </ScrollView>
      <Edge width={m.width} height={m.top + 10 * m.s} />
      <Edge width={m.width} height={barSpace(m) + 34 * m.s} foot />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  title: {
    textShadowColor: "#120833",
    textShadowOffset: { width: 0, height: 3 },
    textShadowRadius: 0.01,
  },
  edge: { position: "absolute", left: 0, right: 0 },
  head: { top: 0 },
  foot: { bottom: 0 },
});
