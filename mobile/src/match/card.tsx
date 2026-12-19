import { useEffect, useMemo, useRef } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { cardFaces } from "../assets";
import { colors, font, ink } from "../theme";
import type { Fx } from "./fx";
import type { Pose, Spawn } from "./layout";
import { DEAL_FLY_MS } from "./scene";
import { popIn } from "./pop";
import { sprites } from "./sprites";

export const FLY_MS = 430;
const FLY = { duration: FLY_MS, easing: Easing.bezier(0.3, 0, 0.2, 1) };
const DEAL = { duration: DEAL_FLY_MS, easing: Easing.bezier(0.3, 0, 0.2, 1) };
const HAND = { duration: 420, dampingRatio: 0.68 };
const POP = { duration: 380, dampingRatio: 0.5 };
const WOBBLE = { duration: 460, dampingRatio: 0.38 };
const SWEEP = { duration: 360, easing: Easing.in(Easing.back(1.4)) };
const SWEEP_SOFT = { duration: 360, easing: Easing.in(Easing.quad) };

export type HandTouch = {
  enabled: boolean;
  line: number;
  onTap: (card: number | null) => void;
  onDrop: (card: number | null) => void;
  onHold: (card: number | null) => void;
  onOut: (out: boolean) => void;
};

type Props = {
  card: number | null;
  width: number;
  height: number;
  pose: Pose;
  spawn: Spawn;
  seat: number;
  color: string;
  mode?: "high" | "low";
  fx: Fx;
  index: number;
  touch?: HandTouch;
};

function hop(up: number, down: number) {
  return withSequence(
    withTiming(1, { duration: up, easing: Easing.out(Easing.quad) }),
    withTiming(0, { duration: down, easing: Easing.in(Easing.quad) }),
  );
}

function squash(flight: number) {
  return withSequence(
    withTiming(0.8, { duration: 90 }),
    withDelay(flight - 190, withTiming(-0.9, { duration: 80 })),
    withSpring(0, WOBBLE),
  );
}

export function Card({
  card,
  width,
  height,
  pose,
  spawn,
  seat,
  color,
  mode,
  fx,
  index,
  touch,
}: Props) {
  const dealt = pose.kind === "deal";
  const x = useSharedValue(spawn.x);
  const y = useSharedValue(spawn.y);
  const rot = useSharedValue(spawn.rot);
  const scale = useSharedValue(spawn.scale);
  const flip = useSharedValue(spawn.face ? 1 : 0);
  const born = useSharedValue(dealt ? 0 : 1);
  const arc = useSharedValue(0);
  const sq = useSharedValue(0);
  const lift = useSharedValue(0);
  const dim = useSharedValue(0);
  const glow = useSharedValue(0);
  const fade = useSharedValue(1);
  const dx = useSharedValue(0);
  const dy = useSharedValue(0);
  const tilt = useSharedValue(0);
  const drag = useSharedValue(0);
  const press = useSharedValue(0);
  const bob = useSharedValue(0);
  const nope = useSharedValue(0);
  const first = useRef(true);
  const { kind, delay, gone, face } = pose;
  const [toX, toY, toRot, toScale] = [pose.x, pose.y, pose.rot, pose.scale];
  const [toLift, toGlow, toDim] = [pose.lift, pose.glow, pose.dim];
  const hand = !!touch;
  const ready = !!touch?.enabled;

  useEffect(() => {
    const fresh = first.current;
    first.current = false;
    const timers: ReturnType<typeof setTimeout>[] = [];
    if (kind === "deal" && fresh) {
      born.set(withSpring(1, POP));
      x.set(withDelay(delay, withTiming(toX, DEAL)));
      y.set(withDelay(delay, withTiming(toY, DEAL)));
      rot.set(withDelay(delay, withTiming(toRot, DEAL)));
      scale.set(withDelay(delay, withTiming(toScale, DEAL)));
      arc.set(withDelay(delay, hop(210, 250)));
      sq.set(withDelay(delay, squash(DEAL_FLY_MS)));
      flip.set(withDelay(delay + 170, withTiming(face ? 1 : 0, { duration: 230 })));
      if (gone) {
        fade.set(withDelay(delay + DEAL_FLY_MS - 70, withTiming(0, { duration: 70 })));
        timers.push(setTimeout(() => fx.poke(seat), delay + DEAL_FLY_MS - 60));
      }
    } else if (kind === "play") {
      fx.streak(seat, x.get(), y.get(), toX, toY, FLY_MS);
      x.set(withTiming(toX, FLY));
      y.set(withTiming(toY, FLY));
      rot.set(withTiming(toRot, { duration: FLY_MS, easing: Easing.out(Easing.cubic) }));
      scale.set(withTiming(toScale, FLY));
      arc.set(hop(190, 240));
      sq.set(squash(FLY_MS));
      flip.set(withDelay(50, withTiming(1, { duration: 210 })));
      timers.push(setTimeout(() => fx.land(seat, toX, toY), FLY_MS - 40));
    } else if (kind === "sweep") {
      x.set(withDelay(delay, withTiming(toX, SWEEP)));
      y.set(withDelay(delay, withTiming(toY, SWEEP)));
      rot.set(withDelay(delay, withTiming(toRot, SWEEP_SOFT)));
      scale.set(withDelay(delay, withTiming(toScale, SWEEP_SOFT)));
      fade.set(withDelay(delay + 300, withTiming(0, { duration: 60 })));
    } else {
      const spring = kind === "won" ? POP : HAND;
      x.set(withSpring(toX, spring));
      y.set(withSpring(toY, spring));
      rot.set(withSpring(toRot, spring));
      scale.set(withSpring(toScale, spring));
      flip.set(withTiming(face ? 1 : 0, { duration: 230 }));
      if (kind === "won" && toGlow) sq.set(withSequence(withTiming(1, POP), withSpring(0)));
    }
    return () => timers.forEach(clearTimeout);
  }, [
    toX,
    toY,
    toRot,
    toScale,
    toGlow,
    kind,
    delay,
    gone,
    face,
    seat,
    fx,
    x,
    y,
    rot,
    scale,
    flip,
    born,
    arc,
    sq,
    fade,
  ]);

  useEffect(() => {
    lift.set(withTiming(toLift, { duration: 200 }));
    glow.set(withTiming(toGlow ? 1 : 0, { duration: 140 }));
    dim.set(withTiming(toDim ? 1 : 0, { duration: 200 }));
  }, [toLift, toGlow, toDim, lift, glow, dim]);

  useEffect(() => {
    if (!hand) return;
    bob.set(
      withDelay(
        index * 170,
        withRepeat(withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.sin) }), -1, true),
      ),
    );
  }, [hand, index, bob]);

  const line = touch?.line ?? 0;
  const hot = fx.hot;
  const { onTap, onDrop, onHold, onOut } = touch ?? {};
  const gesture = useMemo(() => {
    const pan = Gesture.Pan()
      .enabled(ready)
      .minDistance(8)
      .onStart(() => {
        drag.set(withTiming(1, { duration: 120 }));
        if (onHold) runOnJS(onHold)(card);
      })
      .onUpdate((event) => {
        dx.set(event.translationX);
        dy.set(event.translationY);
        const lean = Math.max(-18, Math.min(18, event.velocityX * 0.014));
        tilt.set(tilt.get() + (lean - tilt.get()) * 0.3);
        const over = y.get() + event.translationY < line ? 1 : 0;
        if (over !== hot.get()) {
          hot.set(over);
          if (onOut) runOnJS(onOut)(over === 1);
        }
      })
      .onEnd(() => {
        drag.set(withTiming(0, { duration: 160 }));
        tilt.set(withSpring(0, WOBBLE));
        if (hot.get() === 1) {
          x.set(x.get() + dx.get());
          y.set(y.get() + dy.get());
          dx.set(0);
          dy.set(0);
          hot.set(0);
          if (onDrop) runOnJS(onDrop)(card);
        } else {
          dx.set(withSpring(0, HAND));
          dy.set(withSpring(0, HAND));
          if (onHold) runOnJS(onHold)(null);
        }
      });
    const tap = Gesture.Tap()
      .maxDuration(600)
      .onBegin(() => {
        press.set(withTiming(1, { duration: 70 }));
      })
      .onEnd(() => {
        if (ready && onTap) runOnJS(onTap)(card);
        else
          nope.set(
            withSequence(
              withTiming(1, { duration: 50 }),
              withTiming(-1, { duration: 80 }),
              withTiming(0.6, { duration: 70 }),
              withTiming(0, { duration: 60 }),
            ),
          );
      })
      .onFinalize(() => {
        press.set(withTiming(0, { duration: 180 }));
      });
    return Gesture.Race(pan, tap);
  }, [ready, card, line, hot, onTap, onDrop, onHold, onOut, x, y, dx, dy, tilt, drag, press, nope]);

  const outer = useAnimatedStyle(() => {
    const raise = Math.max(lift.value, arc.value, drag.value, press.value * 0.7);
    const idle = hand ? (bob.value - 0.5) * (ready ? 7 : 3) * (1 - drag.value) : 0;
    return {
      opacity: fade.value,
      transform: [
        { translateX: x.value + dx.value + nope.value * 6 },
        { translateY: y.value + dy.value + idle - arc.value * 22 - press.value * 12 },
        { scale: scale.value * born.value * (1 + 0.1 * raise) },
      ],
    };
  });
  const turn = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rot.value * (1 - drag.value) + tilt.value + nope.value * 3}deg` }],
  }));
  const shadow = useAnimatedStyle(() => {
    const raise = Math.max(lift.value, arc.value, drag.value, press.value * 0.7);
    return {
      opacity: 0.6 - 0.28 * raise,
      transform: [
        { translateX: 2 + 6 * raise },
        { translateY: 5 + 20 * raise },
        { rotate: `${rot.value * (1 - drag.value) + tilt.value}deg` },
        { scale: 1 - 0.04 * raise },
      ],
    };
  });
  const body = useAnimatedStyle(() => {
    const half = flip.value < 0.5 ? flip.value * 180 : (flip.value - 1) * 180;
    return {
      transform: [
        { perspective: 700 },
        { rotateY: `${half}deg` },
        { scaleX: 1 - 0.1 * sq.value },
        { scaleY: 1 + 0.13 * sq.value },
      ],
    };
  });
  const front = useAnimatedStyle(() => ({ opacity: flip.value < 0.5 ? 0 : 1 }));
  const shade = useAnimatedStyle(() => ({ opacity: dim.value * 0.5 }));
  const ring = useAnimatedStyle(() => ({ opacity: glow.value }));

  const radius = width * 0.085;
  const rim = Math.max(3, width * 0.035);
  const chip = width * 0.27;
  const frame = { left: -width / 2, top: -height / 2, width, height };

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View
        style={[styles.card, { zIndex: pose.z }, outer]}
        pointerEvents={hand ? "auto" : "none"}
        accessible={hand}
        accessibilityRole="button"
        accessibilityLabel={`${ready ? "Play" : "Card"} ${card ?? "hidden"}`}
      >
        <Animated.View style={[styles.shadow, frame, { borderRadius: radius }, shadow]} />
        <Animated.View style={[styles.card, turn]}>
          <Animated.View style={[styles.body, frame, { borderRadius: radius }, body]}>
            <Animated.View
              style={[
                styles.ring,
                { borderRadius: radius + 6, borderColor: color, backgroundColor: color },
                ring,
              ]}
            />
            <View style={[styles.paper, { borderRadius: radius }]}>
              <View style={[styles.art, { margin: rim, borderRadius: radius - rim }]}>
                <Image source={{ uri: sprites.back }} style={styles.fill} />
                {card !== null && (
                  <Animated.Image source={cardFaces[card]} style={[styles.fill, front]} />
                )}
              </View>
              <Animated.View style={[styles.fill, styles.shade, shade]} />
            </View>
            {card !== null && (
              <Animated.View
                style={[
                  styles.chip,
                  { width: chip, height: chip, borderRadius: chip / 2, left: -chip * 0.3 },
                  { top: -chip * 0.3 },
                  front,
                ]}
              >
                <Text style={[styles.rank, { fontSize: chip * 0.56 }]} allowFontScaling={false}>
                  {card}
                </Text>
              </Animated.View>
            )}
            {mode && (
              <Animated.Image
                entering={popIn()}
                source={{ uri: mode === "high" ? sprites.high : sprites.low }}
                style={[styles.mode, { width: width * 0.62, height: width * 0.62 }]}
              />
            )}
          </Animated.View>
        </Animated.View>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  card: { position: "absolute", left: 0, top: 0 },
  fill: { position: "absolute", left: 0, top: 0, width: "100%", height: "100%" },
  shadow: { position: "absolute", backgroundColor: ink },
  body: { position: "absolute" },
  paper: {
    flex: 1,
    overflow: "hidden",
    backgroundColor: colors.white,
    borderWidth: 2.5,
    borderColor: ink,
  },
  art: { flex: 1, overflow: "hidden", backgroundColor: colors.paper },
  shade: { backgroundColor: ink },
  ring: { position: "absolute", left: -6, top: -6, right: -6, bottom: -6, borderWidth: 3 },
  chip: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ink,
    borderWidth: 2,
    borderColor: colors.white,
  },
  rank: { fontFamily: font, color: colors.white, includeFontPadding: false },
  mode: { position: "absolute", right: "-22%", top: "-16%" },
});
