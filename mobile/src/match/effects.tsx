import { memo, useEffect, useMemo } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { colors } from "../theme";
import type { Sprites } from "./sprites";

export type Shower = {
  id: string;
  x: number;
  y: number;
  spread: number;
  fall: number;
  count: number;
};

type Piece = {
  x: number;
  y: number;
  drift: number;
  fall: number;
  sway: number;
  beat: number;
  spin: number;
  flip: number;
  wait: number;
  size: number;
  tone: string | null;
};

const TONES = [colors.gold, colors.goldLit, "#fff3cf", colors.gold, "#c8922e"];

function seeded(seed: string) {
  let state = 2166136261;
  for (const character of seed) state = Math.imul(state ^ character.charCodeAt(0), 16777619);
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return ((state >>> 0) % 10000) / 10000;
  };
}

function Flake({ piece, t, sprites }: { piece: Piece; t: SharedValue<number>; sprites: Sprites }) {
  const style = useAnimatedStyle(() => {
    const p = Math.max(0, Math.min(1, (t.value - piece.wait) / (1 - piece.wait)));
    const rise = Math.sin(Math.min(1, p * 3.2) * Math.PI * 0.5);
    return {
      opacity: p <= 0 ? 0 : p > 0.78 ? (1 - p) / 0.22 : 1,
      transform: [
        { translateX: piece.x + piece.drift * p + Math.sin(p * piece.beat) * piece.sway },
        { translateY: piece.y - rise * 26 + piece.fall * p * p },
        { rotate: `${piece.spin * p}deg` },
        { rotateX: `${piece.flip * p}deg` },
      ],
    };
  });
  if (!piece.tone)
    return (
      <Animated.Image
        source={{ uri: sprites.petal.uri }}
        style={[styles.piece, { width: piece.size, height: piece.size * 1.3 }, style]}
      />
    );
  return (
    <Animated.View
      style={[
        styles.piece,
        {
          width: piece.size * 0.62,
          height: piece.size,
          backgroundColor: piece.tone,
          borderRadius: 1,
        },
        style,
      ]}
    />
  );
}

export const Confetti = memo(function Confetti({
  shower,
  sprites,
}: {
  shower: Shower;
  sprites: Sprites;
}) {
  const t = useSharedValue(0);
  const pieces = useMemo(() => {
    const random = seeded(shower.id);
    return Array.from({ length: shower.count }, (_, index): Piece => ({
      x: shower.x + (random() - 0.5) * shower.spread,
      y: shower.y + (random() - 0.5) * 30,
      drift: (random() - 0.5) * 70,
      fall: shower.fall * (0.7 + random() * 0.6),
      sway: 6 + random() * 12,
      beat: 5 + random() * 7,
      spin: (random() - 0.5) * 900,
      flip: 360 + random() * 720,
      wait: random() * 0.28,
      size: 7 + random() * 5,
      tone: index % 3 === 0 ? null : TONES[index % TONES.length],
    }));
  }, [shower]);

  useEffect(() => {
    t.set(withTiming(1, { duration: 1500, easing: Easing.linear }));
  }, [t]);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {pieces.map((piece, index) => (
        <Flake key={index} piece={piece} t={t} sprites={sprites} />
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  piece: { position: "absolute", left: 0, top: 0 },
});
