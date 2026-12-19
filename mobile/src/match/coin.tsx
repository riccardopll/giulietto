import { useEffect, useRef } from "react";
import { StyleSheet } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { jolt, room, shadeAt, strike } from "./light";
import type { Point } from "./layout";
import type { Sprites } from "./sprites";

const SIZE = 30;

type Props = {
  sprites: Sprites;
  at: Point;
  exit: Point;
  rot: number;
  size: number;
  z: number;
  shown: boolean;
  dropDelay: number;
  gone: boolean;
  goneDelay: number;
};

export function Coin({
  sprites,
  at,
  exit,
  rot,
  size,
  z,
  shown,
  dropDelay,
  gone,
  goneDelay,
}: Props) {
  const x = useSharedValue(at.x);
  const y = useSharedValue(at.y);
  const turn = useSharedValue(rot);
  const air = useSharedValue(gone ? 0 : 1);
  const fade = useSharedValue(0);
  const spin = useSharedValue(0);
  const state = useRef<"hidden" | "table" | "gone">("hidden");

  useEffect(() => {
    if (state.current === "hidden" && shown && !gone) {
      state.current = "table";
      fade.set(withDelay(dropDelay, withTiming(1, { duration: 90 })));
      air.set(
        withDelay(
          dropDelay,
          withSequence(
            withTiming(0, { duration: 240, easing: Easing.in(Easing.quad) }),
            withTiming(0.22, { duration: 70 }),
            withTiming(0, { duration: 90, easing: Easing.in(Easing.quad) }),
          ),
        ),
      );
      strike(at.x, at.y, 0.35, dropDelay + 240);
      return;
    }
    if (state.current === "table" && gone) {
      state.current = "gone";
      const roll = { duration: 950, easing: Easing.bezier(0.5, 0, 0.9, 0.6) };
      air.set(
        withDelay(
          goneDelay,
          withSequence(
            withTiming(1.5, { duration: 170, easing: Easing.out(Easing.quad) }),
            withTiming(0.9, { duration: 260 }),
          ),
        ),
      );
      x.set(
        withDelay(
          goneDelay,
          withSequence(
            withTiming(at.x - (exit.x - at.x) * 0.06, { duration: 170 }),
            withTiming(exit.x, roll),
          ),
        ),
      );
      y.set(
        withDelay(
          goneDelay + 170,
          withTiming(exit.y, { duration: 950, easing: Easing.in(Easing.cubic) }),
        ),
      );
      spin.set(
        withDelay(
          goneDelay + 120,
          withTiming(5, { duration: 1000, easing: Easing.in(Easing.quad) }),
        ),
      );
      turn.set(withDelay(goneDelay, withTiming(rot + 300, { duration: 1100 })));
      fade.set(withDelay(goneDelay + 1100, withTiming(0, { duration: 60 })));
    }
  }, [
    x,
    y,
    turn,
    air,
    fade,
    spin,
    at.x,
    at.y,
    exit.x,
    exit.y,
    rot,
    shown,
    dropDelay,
    gone,
    goneDelay,
  ]);

  const outer = useAnimatedStyle(() => {
    const bump = air.value < 0.05 ? jolt(x.value, y.value) : { x: 0, y: 0, hop: 0 };
    return {
      opacity: fade.value,
      transform: [
        { translateX: x.value + bump.x * 1.4 },
        { translateY: y.value + bump.y * 1.4 },
        { rotate: `${turn.value}deg` },
        { scaleX: Math.max(0.16, Math.abs(Math.cos(spin.value * Math.PI))) },
        { scale: (size / (SIZE - 4)) * (1 + air.value * 0.7 + bump.hop * 0.1) },
      ],
    };
  });
  const cast = useAnimatedStyle(() => {
    const dx = (x.value - room.lampX.value) / 250;
    const dy = (y.value - room.lampY.value) / 250;
    return {
      shadowOffset: {
        width: dx * (2 + 14 * air.value),
        height: dy * (2 + 14 * air.value) + 1.2 + 6 * air.value,
      },
      shadowRadius: 1.2 + 6 * air.value,
      shadowOpacity: 0.75 - 0.3 * air.value,
    };
  });
  const shade = useAnimatedStyle(() => ({ opacity: shadeAt(x.value, y.value) * 0.8 }));

  return (
    <Animated.View style={[styles.coin, { zIndex: z }, outer]}>
      <Animated.View style={[styles.caster, cast]} />
      <Animated.Image source={sprites.coin} style={styles.fill} />
      <Animated.Image source={sprites.shade} style={[styles.shade, shade]} />
    </Animated.View>
  );
}

export function Shower({ sprites, at, count }: { sprites: Sprites; at: Point; count: number }) {
  return Array.from({ length: count }, (_, index) => (
    <Falling key={index} sprites={sprites} at={at} index={index} count={count} />
  ));
}

function Falling({
  sprites,
  at,
  index,
  count,
}: {
  sprites: Sprites;
  at: Point;
  index: number;
  count: number;
}) {
  const drop = useSharedValue(0);
  const angle = (index / count) * Math.PI * 2 + (index % 2) * 0.4;
  const reach = 96 + ((index * 37) % 44);
  useEffect(() => {
    drop.set(withDelay(index * 55, withSpring(1, { mass: 0.7, stiffness: 150, damping: 12 })));
  }, [drop, index]);
  const style = useAnimatedStyle(() => ({
    opacity: Math.min(1, drop.value * 4),
    transform: [
      { translateX: at.x + Math.cos(angle) * reach * drop.value },
      { translateY: at.y + Math.sin(angle) * reach * 0.8 * drop.value },
      { rotate: `${index * 47 + drop.value * 220}deg` },
      { scale: 1.9 - 0.9 * Math.min(1, drop.value) },
    ],
  }));
  return (
    <Animated.View style={[styles.coin, style]}>
      <Animated.View style={[styles.caster, styles.resting]} />
      <Animated.Image source={sprites.coin} style={styles.fill} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  coin: { position: "absolute", left: -SIZE / 2, top: -SIZE / 2, width: SIZE, height: SIZE },
  fill: { position: "absolute", left: 0, top: 0, width: SIZE, height: SIZE },
  caster: {
    position: "absolute",
    left: 3,
    top: 4,
    width: SIZE - 6,
    height: SIZE - 6,
    borderRadius: SIZE,
    backgroundColor: "#5a380a",
    shadowColor: "#000",
  },
  resting: { shadowOffset: { width: 0, height: 2 }, shadowRadius: 2, shadowOpacity: 0.7 },
  shade: { position: "absolute", left: 2, top: 2, width: SIZE - 4, height: SIZE - 4 },
});
