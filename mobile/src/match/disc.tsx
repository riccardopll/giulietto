import { useEffect, useRef } from "react";
import { StyleSheet } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { clock, jolt, room, shadeAt, strike } from "./light";
import type { Point } from "./layout";
import type { Sprite, Sprites } from "./sprites";

const BASE = 84;
const FACE = 78;
const SETTLE = { mass: 0.6, stiffness: 260, damping: 18 };
const POP = { mass: 0.5, stiffness: 340, damping: 10 };

export type DiscMove = "hold" | "arc" | "slam" | "slide" | "away" | "flow";
export type DiscPose = Point & {
  rot: number;
  size: number;
  z: number;
  move: DiscMove;
  delay: number;
};

type Props = {
  value: number;
  face: Sprite;
  sprites: Sprites;
  pose: DiscPose;
  spawn: Point;
  pickable: boolean;
  blocked: boolean;
  verdict: "hit" | "miss" | null;
  verdictDelay: number;
  onPick?: (value: number) => void;
};

export function Disc({
  value,
  face,
  sprites,
  pose,
  spawn,
  pickable,
  blocked,
  verdict,
  verdictDelay,
  onPick,
}: Props) {
  const x = useSharedValue(spawn.x);
  const y = useSharedValue(spawn.y);
  const rot = useSharedValue(pose.rot - 220);
  const scale = useSharedValue(pose.size / FACE);
  const air = useSharedValue(0);
  const touch = useSharedValue(0);
  const held = useSharedValue(0);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);
  const homeX = useSharedValue(pose.x);
  const homeY = useSharedValue(pose.y);
  const halo = useSharedValue(0);
  const scorch = useSharedValue(0);
  const ring = useSharedValue(0);
  const first = useRef(true);
  const { move, delay, z } = pose;
  const idle = pickable && !blocked && move === "arc";
  const [toX, toY, toRot, toScale] = [pose.x, pose.y, pose.rot, pose.size / FACE];

  useEffect(() => {
    const mounted = first.current;
    first.current = false;
    homeX.set(toX);
    homeY.set(toY);
    if (move === "hold") {
      x.set(toX);
      y.set(toY);
      rot.set(toRot - 220);
      scale.set(toScale);
      return;
    }
    if (move === "arc" || move === "slide") {
      const glide = { duration: move === "arc" ? 520 : 560, easing: Easing.out(Easing.poly(3)) };
      x.set(withDelay(delay, withTiming(toX, glide)));
      y.set(withDelay(delay, withTiming(toY, glide)));
      rot.set(withDelay(delay, withTiming(toRot, glide)));
      scale.set(withDelay(delay, withTiming(toScale, glide)));
      if (move === "slide" && mounted) strike(toX, toY, 0.5, delay + 330);
      return;
    }
    if (move === "slam") {
      const carry = { duration: 330, easing: Easing.inOut(Easing.cubic) };
      x.set(withTiming(toX, carry));
      y.set(withTiming(toY, carry));
      rot.set(withTiming(toRot, carry));
      scale.set(
        withSequence(
          withTiming(toScale * 1.5, { duration: 230, easing: Easing.out(Easing.quad) }),
          withTiming(toScale * 0.93, { duration: 110, easing: Easing.in(Easing.cubic) }),
          withSpring(toScale, POP),
        ),
      );
      air.set(
        withSequence(
          withTiming(1, { duration: 230 }),
          withTiming(0, { duration: 110, easing: Easing.in(Easing.cubic) }),
        ),
      );
      ring.set(0);
      ring.set(withDelay(340, withTiming(1, { duration: 420, easing: Easing.out(Easing.quad) })));
      strike(toX, toY, 1.5, 335);
      return;
    }
    if (move === "away") {
      const leave = { duration: 400, easing: Easing.in(Easing.quad) };
      x.set(withDelay(delay, withTiming(toX, leave)));
      y.set(withDelay(delay, withTiming(toY, leave)));
      rot.set(withDelay(delay, withTiming(toRot + 160, leave)));
      return;
    }
    x.set(withSpring(toX, SETTLE));
    y.set(withSpring(toY, SETTLE));
    rot.set(withSpring(toRot, SETTLE));
    scale.set(withSpring(toScale, SETTLE));
  }, [x, y, rot, scale, air, ring, homeX, homeY, move, delay, toX, toY, toRot, toScale]);

  useEffect(() => {
    if (verdict === "hit") {
      halo.set(withDelay(verdictDelay, withTiming(1, { duration: 260 })));
      air.set(
        withDelay(
          verdictDelay,
          withSequence(withTiming(0.8, { duration: 140 }), withTiming(0, { duration: 220 })),
        ),
      );
    } else if (verdict === "miss") {
      scorch.set(withDelay(verdictDelay, withTiming(0.5, { duration: 300 })));
      rot.set(
        withDelay(
          verdictDelay,
          withSequence(
            withTiming(toRot - 16, { duration: 70 }),
            withTiming(toRot + 13, { duration: 90 }),
            withTiming(toRot - 8, { duration: 80 }),
            withSpring(toRot + 5, SETTLE),
          ),
        ),
      );
    } else {
      halo.set(withTiming(0, { duration: 200 }));
      scorch.set(withTiming(0, { duration: 200 }));
    }
  }, [halo, scorch, air, rot, verdict, verdictDelay, toRot]);

  const press = () => {
    "worklet";
    touch.set(withTiming(1, { duration: 70 }));
  };
  const release = () => {
    "worklet";
    held.set(0);
    touch.set(withTiming(0, { duration: 200 }));
  };
  const refuse = () => {
    "worklet";
    x.set(
      withSequence(
        withTiming(homeX.value - 7, { duration: 50 }),
        withTiming(homeX.value + 6, { duration: 70 }),
        withTiming(homeX.value - 4, { duration: 60 }),
        withSpring(homeX.value, SETTLE),
      ),
    );
  };
  const pick = (chosen: number) => onPick?.(chosen);
  const pan = Gesture.Pan()
    .enabled(pickable && !blocked)
    .minDistance(5)
    .onBegin(press)
    .onStart(() => {
      held.set(1);
      startX.set(x.value);
      startY.set(y.value);
    })
    .onUpdate((event) => {
      x.set(startX.value + event.translationX);
      y.set(startY.value + event.translationY);
      rot.set(rot.value + event.velocityX * 0.0012);
    })
    .onEnd((event) => {
      held.set(0);
      if (Math.hypot(event.translationX, event.translationY) > 40) {
        scheduleOnRN(pick, value);
        return;
      }
      x.set(withSpring(homeX.value, SETTLE));
      y.set(withSpring(homeY.value, SETTLE));
    })
    .onFinalize(release);
  const tap = Gesture.Tap()
    .enabled(pickable)
    .maxDuration(450)
    .onBegin(press)
    .onEnd((_event, success) => {
      if (!success) return;
      if (blocked) refuse();
      else scheduleOnRN(pick, value);
    })
    .onFinalize(release);

  const outer = useAnimatedStyle(() => {
    const height = Math.max(air.value, touch.value * 0.7);
    const bump = height < 0.05 ? jolt(x.value, y.value) : { x: 0, y: 0, hop: 0 };
    const wave = idle ? Math.max(0, Math.sin((clock.value * 6 - value * 0.035) * Math.PI * 2)) : 0;
    const ripple = wave * wave * wave * wave * (1 - touch.value);
    return {
      zIndex: held.value || touch.value > 0.01 ? 950 : z,
      transform: [
        { translateX: x.value + bump.x },
        { translateY: y.value + bump.y - ripple * 3 },
        { rotate: `${rot.value}deg` },
        { scale: scale.value * (1 + 0.13 * touch.value + 0.06 * bump.hop + 0.05 * ripple) },
      ],
    };
  });
  const cast = useAnimatedStyle(() => {
    const height = Math.max(air.value, touch.value * 0.7);
    const size = Math.max(0.2, scale.value);
    const dx = (x.value - room.lampX.value) / 250;
    const dy = (y.value - room.lampY.value) / 250;
    const wx = dx * (3 + 22 * height);
    const wy = dy * (3 + 22 * height) + 2 + 8 * height;
    const angle = (-rot.value * Math.PI) / 180;
    return {
      shadowOffset: {
        width: (wx * Math.cos(angle) - wy * Math.sin(angle)) / size,
        height: (wx * Math.sin(angle) + wy * Math.cos(angle)) / size,
      },
      shadowRadius: (2 + 13 * height) / size,
      shadowOpacity: 0.7 - 0.28 * height,
    };
  });
  const shade = useAnimatedStyle(() => ({
    opacity: Math.max(scorch.value, shadeAt(x.value, y.value) * 0.9),
  }));
  const gleam = useAnimatedStyle(() => ({ opacity: halo.value }));
  const dust = useAnimatedStyle(() => ({
    opacity: ring.value === 0 ? 0 : (1 - ring.value) * 0.9,
    transform: [{ scale: 0.7 + ring.value * 1.5 }],
  }));

  return (
    <GestureDetector gesture={Gesture.Race(pan, tap)}>
      <Animated.View
        style={[styles.disc, outer]}
        accessible={pickable}
        accessibilityLabel={`${pickable ? "Predict" : "Disc"} ${value}`}
      >
        <Animated.Image source={sprites.puff} style={[styles.puff, dust]} />
        <Animated.Image source={sprites.glow} style={[styles.halo, gleam]} />
        <Animated.View style={[styles.caster, cast]} />
        <Animated.Image source={face} style={styles.fill} />
        <Animated.Image source={sprites.shade} style={[styles.shade, shade]} />
        <Animated.View style={[styles.brass, gleam]} />
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  disc: { position: "absolute", left: -BASE / 2, top: -BASE / 2, width: BASE, height: BASE },
  fill: { position: "absolute", left: 0, top: 0, width: BASE, height: BASE },
  caster: {
    position: "absolute",
    left: 4,
    top: 6,
    width: BASE - 8,
    height: BASE - 8,
    borderRadius: BASE,
    backgroundColor: "#3a220f",
    shadowColor: "#000",
  },
  shade: { position: "absolute", left: 3, top: 3, width: FACE, height: FACE },
  halo: {
    position: "absolute",
    left: -BASE * 0.4,
    top: -BASE * 0.4,
    width: BASE * 1.8,
    height: BASE * 1.8,
  },
  puff: {
    position: "absolute",
    left: -BASE * 0.25,
    top: -BASE * 0.25,
    width: BASE * 1.5,
    height: BASE * 1.5,
  },
  brass: {
    position: "absolute",
    left: 1,
    top: 1,
    width: BASE - 2,
    height: BASE - 2,
    borderRadius: BASE,
    borderWidth: 4,
    borderColor: "#f6dc8c",
  },
});
