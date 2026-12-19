import { useEffect } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { cardBack, cardFaces } from "../assets";
import { colors } from "../theme";
import type { Pose, Spawn } from "./layout";

const FLY_X = { duration: 430, dampingRatio: 0.8 };
const FLY_Y = { duration: 370, dampingRatio: 0.8 };
const HAND = { duration: 360, dampingRatio: 0.74 };
const TURN = { duration: 420, dampingRatio: 0.85 };
const POP = { duration: 300, dampingRatio: 0.55 };
const SWEEP = { duration: 300, easing: Easing.in(Easing.quad) };

function after(delay: number, animation: number) {
  return delay > 0 ? withDelay(delay, animation) : animation;
}

export function Card({
  card,
  width,
  height,
  pose,
  spawn,
  onPress,
}: {
  card: number;
  width: number;
  height: number;
  pose: Pose;
  spawn: Spawn;
  onPress?: () => void;
}) {
  const x = useSharedValue(spawn.x);
  const y = useSharedValue(spawn.y);
  const rot = useSharedValue(spawn.rot);
  const scale = useSharedValue(spawn.scale);
  const flip = useSharedValue(spawn.face ? 1 : 0);
  const lift = useSharedValue(0);
  const arc = useSharedValue(0);
  const glow = useSharedValue(0);
  const dim = useSharedValue(0);
  const fade = useSharedValue(1);
  const touch = useSharedValue(0);
  const { zone, gone, delay, face } = pose;
  const [toX, toY, toRot, toScale, toLift] = [pose.x, pose.y, pose.rot, pose.scale, pose.lift];
  const [toGlow, toDim] = [pose.glow, pose.dim];

  useEffect(() => {
    const hand = zone === "hand";
    x.set(after(delay, gone ? withTiming(toX, SWEEP) : withSpring(toX, hand ? HAND : FLY_X)));
    y.set(after(delay, gone ? withTiming(toY, SWEEP) : withSpring(toY, hand ? HAND : FLY_Y)));
  }, [x, y, toX, toY, zone, gone, delay]);

  useEffect(() => {
    rot.set(after(delay, gone ? withTiming(toRot, SWEEP) : withSpring(toRot, TURN)));
  }, [rot, toRot, gone, delay]);

  useEffect(() => {
    scale.set(
      after(delay, gone ? withTiming(toScale, SWEEP) : withSpring(toScale, toGlow ? POP : TURN)),
    );
  }, [scale, toScale, toGlow, gone, delay]);

  useEffect(() => {
    flip.set(
      withDelay(
        delay + 50,
        withTiming(face ? 1 : 0, { duration: 300, easing: Easing.inOut(Easing.quad) }),
      ),
    );
  }, [flip, face, delay]);

  useEffect(() => {
    if (zone !== "trick") return;
    arc.set(
      withSequence(
        withTiming(1, { duration: 150, easing: Easing.out(Easing.quad) }),
        withTiming(0, { duration: 330, easing: Easing.in(Easing.quad) }),
      ),
    );
  }, [arc, zone]);

  useEffect(() => {
    lift.set(withTiming(toLift, { duration: 220 }));
    glow.set(withTiming(toGlow ? 1 : 0, { duration: 180 }));
    dim.set(withTiming(toDim ? 1 : 0, { duration: 220 }));
  }, [lift, glow, dim, toLift, toGlow, toDim]);

  useEffect(() => {
    fade.set(
      gone
        ? withDelay(delay + 170, withTiming(0, { duration: 130 }))
        : withTiming(1, { duration: 120 }),
    );
  }, [fade, gone, delay]);

  const outer = useAnimatedStyle(() => ({
    opacity: fade.value,
    transform: [
      { translateX: x.value },
      { translateY: y.value - 10 * touch.value },
      { rotate: `${rot.value}deg` },
      { scale: scale.value * (1 + 0.1 * Math.max(lift.value, arc.value, touch.value / 2)) },
    ],
  }));
  const body = useAnimatedStyle(() => {
    const raise = Math.max(lift.value, arc.value, touch.value / 2);
    const turn = flip.value < 0.5 ? flip.value * 180 : (flip.value - 1) * 180;
    return {
      shadowOpacity: 0.22 + 0.16 * raise,
      shadowRadius: 2 + 12 * raise,
      shadowOffset: { width: 0, height: 1 + 11 * raise },
      transform: [{ perspective: 600 }, { rotateY: `${turn}deg` }],
    };
  });
  const front = useAnimatedStyle(() => ({ opacity: flip.value < 0.5 ? 0 : 1 }));
  const shade = useAnimatedStyle(() => ({ opacity: dim.value * 0.42 }));
  const ring = useAnimatedStyle(() => ({ opacity: glow.value }));
  const radius = width * 0.075;

  return (
    <Animated.View
      style={[
        styles.card,
        { left: -width / 2, top: -height / 2, width, height, zIndex: pose.z },
        outer,
      ]}
    >
      <Pressable
        style={styles.fill}
        disabled={!onPress}
        onPress={onPress}
        onPressIn={() => {
          touch.set(withTiming(1, { duration: 90 }));
        }}
        onPressOut={() => {
          touch.set(withTiming(0, { duration: 180 }));
        }}
        accessibilityRole="button"
        accessibilityLabel={`Card ${card}`}
      >
        <Animated.View style={[styles.body, { borderRadius: radius }, body]}>
          <Animated.View style={[styles.ring, { borderRadius: radius + 3 }, ring]} />
          <View style={[styles.face, { borderRadius: radius }]}>
            <Animated.Image source={cardBack} style={styles.fill} />
            <Animated.Image source={cardFaces[card]} style={[styles.fill, front]} />
            <Animated.View style={[styles.fill, styles.shade, shade]} />
          </View>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { position: "absolute" },
  fill: { position: "absolute", left: 0, top: 0, width: "100%", height: "100%" },
  body: { flex: 1, backgroundColor: colors.card, shadowColor: colors.foreground },
  face: {
    flex: 1,
    overflow: "hidden",
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.mutedForeground,
  },
  shade: { backgroundColor: colors.foreground },
  ring: {
    position: "absolute",
    left: -3,
    top: -3,
    right: -3,
    bottom: -3,
    backgroundColor: colors.gold,
    shadowColor: colors.gold,
    shadowOpacity: 0.9,
    shadowRadius: 9,
    shadowOffset: { width: 0, height: 0 },
  },
});
