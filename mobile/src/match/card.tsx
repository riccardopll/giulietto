import { useEffect, useRef, useState } from "react";
import { Image, StyleSheet, View } from "react-native";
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
import { cardFaces } from "../assets";
import { palette } from "../theme";
import { TABLE_SCALE, type Geometry, type Pose } from "./layout";
import { clock, jolt, room, shadeAt, strike } from "./light";
import { Pop } from "./pop";
import { DEAL_FLIGHT_MS, DECK_MS } from "./scene";
import type { Sprites } from "./sprites";

const HAND = { mass: 0.6, stiffness: 240, damping: 19 };
const SOFT = { mass: 0.7, stiffness: 200, damping: 22 };
const POP = { mass: 0.5, stiffness: 320, damping: 11 };
const TOSS_MS = 500;
const SWEEP_MS = 360;

type Props = {
  id: string;
  card: number | null;
  pose: Pose;
  mode?: "high" | "low";
  order: number;
  g: Geometry;
  sprites: Sprites;
  draggable: boolean;
  playable: boolean;
  onLift: (id: string | null) => void;
  onPlay: (id: string) => void;
};

export function Card({
  id,
  card,
  pose,
  mode,
  order,
  g,
  sprites,
  draggable,
  playable,
  onLift,
  onPlay,
}: Props) {
  const { cardW, cardH } = g;
  const x = useSharedValue(g.deckEntry.x);
  const y = useSharedValue(g.deckEntry.y);
  const rot = useSharedValue(40);
  const scale = useSharedValue(TABLE_SCALE);
  const flip = useSharedValue(0);
  const lift = useSharedValue(0);
  const air = useSharedValue(0);
  const touch = useSharedValue(0);
  const dim = useSharedValue(0);
  const glow = useSharedValue(0);
  const held = useSharedValue(0);
  const far = useSharedValue(0);
  const tilt = useSharedValue(0);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);
  const homeX = useSharedValue(0);
  const homeY = useSharedValue(0);
  const homeRot = useSharedValue(0);
  const holding = useRef(false);
  const [raised, setRaised] = useState(false);
  const last = useRef<Pose["move"] | null>(null);
  const { move, delay, face } = pose;
  const [toX, toY, toRot, toScale, toLift] = [pose.x, pose.y, pose.rot, pose.scale, pose.lift];
  const [toDim, toGlow] = [pose.dim, pose.glow];
  const [deckX, deckY] = [g.centre.x - order * 0.14, g.centre.y - order * 0.26];

  useEffect(() => {
    const from = last.current;
    last.current = move;
    homeX.value = toX;
    homeY.value = toY;
    homeRot.value = toRot;
    lift.value = withTiming(toLift, { duration: 220 });
    if (move === "hold") {
      x.value = toX;
      y.value = toY;
      rot.value = toRot;
      scale.value = toScale;
      flip.value = face ? 1 : 0;
      return;
    }
    if (move === "deal") {
      const drop = { duration: DECK_MS, easing: Easing.out(Easing.cubic) };
      const fly = { duration: DEAL_FLIGHT_MS, easing: Easing.out(Easing.cubic) };
      const land = DECK_MS + delay + DEAL_FLIGHT_MS;
      x.value = withSequence(withTiming(deckX, drop), withDelay(delay, withTiming(toX, fly)));
      y.value = withSequence(withTiming(deckY, drop), withDelay(delay, withTiming(toY, fly)));
      rot.value = withSequence(withTiming(-7, drop), withDelay(delay, withTiming(toRot, fly)));
      scale.value = withSequence(
        withTiming(TABLE_SCALE, drop),
        withDelay(delay, withTiming(toScale, fly)),
      );
      air.value = withDelay(
        DECK_MS + delay,
        withSequence(
          withTiming(1, { duration: DEAL_FLIGHT_MS * 0.35, easing: Easing.out(Easing.quad) }),
          withTiming(0, { duration: DEAL_FLIGHT_MS * 0.65, easing: Easing.in(Easing.quad) }),
        ),
      );
      flip.value = face ? withDelay(land, withTiming(1, { duration: 280 })) : 0;
      if (order === 0) strike(g.centre.x, g.centre.y, 0.9, DECK_MS - 60);
      return;
    }
    if (move === "flow" || move === "raise") {
      const wait = from === "deal" ? delay : 0;
      if (!holding.current) {
        x.value = withDelay(wait, withSpring(toX, HAND));
        y.value = withDelay(wait, withSpring(toY, HAND));
        rot.value = withDelay(wait, withSpring(toRot, HAND));
      }
      scale.value = withDelay(wait, withSpring(toScale, HAND));
      flip.value = withDelay(
        wait,
        withTiming(face ? 1 : 0, { duration: 300, easing: Easing.inOut(Easing.quad) }),
      );
      return;
    }
    if (move === "toss") {
      setRaised(true);
      x.value = withTiming(toX, { duration: TOSS_MS, easing: Easing.out(Easing.poly(3.4)) });
      y.value = withTiming(toY, { duration: TOSS_MS, easing: Easing.out(Easing.poly(3.4)) });
      rot.value = withTiming(toRot, { duration: TOSS_MS, easing: Easing.out(Easing.poly(2.4)) });
      scale.value = withTiming(toScale, {
        duration: TOSS_MS * 0.55,
        easing: Easing.out(Easing.quad),
      });
      air.value = withSequence(
        withTiming(1, { duration: TOSS_MS * 0.26, easing: Easing.out(Easing.quad) }),
        withTiming(0, { duration: TOSS_MS * 0.3, easing: Easing.in(Easing.quad) }),
      );
      flip.value = withTiming(1, { duration: TOSS_MS * 0.42 });
      strike(toX, toY, 1, TOSS_MS * 0.56);
      return;
    }
    if (move === "won") {
      x.value = withSpring(toX, SOFT);
      y.value = withSpring(toY, SOFT);
      rot.value = withSpring(toRot, SOFT);
      scale.value = withSpring(toScale, POP);
      return;
    }
    if (move === "gather") {
      const pull = { duration: 190, easing: Easing.inOut(Easing.quad) };
      x.value = withTiming(toX, pull);
      y.value = withTiming(toY, pull);
      rot.value = withTiming(toRot, pull);
      scale.value = withTiming(toScale, pull);
      return;
    }
    if (move === "sweep") {
      const drag = { duration: SWEEP_MS, easing: Easing.bezier(0.55, 0, 0.15, 1) };
      x.value = withDelay(delay, withTiming(toX, drag));
      y.value = withDelay(delay, withTiming(toY, drag));
      rot.value = withDelay(delay, withTiming(toRot, drag));
      scale.value = withDelay(delay, withTiming(toScale, drag));
      flip.value = withDelay(delay, withTiming(0, { duration: 230 }));
      if (delay === 0 && from !== null && from !== "sweep") strike(toX, toY, 0.8, SWEEP_MS - 40);
      return;
    }
    const leave = { duration: 460, easing: Easing.in(Easing.quad) };
    x.value = withDelay(delay, withTiming(toX, leave));
    y.value = withDelay(delay, withTiming(toY, leave));
    rot.value = withDelay(delay, withTiming(toRot, leave));
    scale.value = withDelay(delay, withTiming(TABLE_SCALE * 0.8, leave));
  }, [
    x,
    y,
    rot,
    scale,
    flip,
    lift,
    air,
    homeX,
    homeY,
    homeRot,
    g,
    move,
    delay,
    face,
    toX,
    toY,
    toRot,
    toScale,
    toLift,
    deckX,
    deckY,
    order,
  ]);

  useEffect(() => {
    if (!raised || move !== "toss") return;
    const timer = setTimeout(() => setRaised(false), TOSS_MS);
    return () => clearTimeout(timer);
  }, [raised, move]);

  useEffect(() => {
    dim.value = withTiming(toDim, { duration: 220 });
    glow.value = withTiming(toGlow ? 1 : 0, { duration: 200 });
  }, [dim, glow, toDim, toGlow]);

  const setHolding = (value: boolean) => {
    holding.current = value;
  };
  const liftY = g.handY(3) - 54 * g.u;
  const playY = g.handY(3) - 92 * g.u;
  const press = () => {
    "worklet";
    touch.value = withTiming(1, { duration: 70 });
  };
  const release = () => {
    "worklet";
    touch.value = withTiming(0, { duration: 200 });
  };
  const pan = Gesture.Pan()
    .enabled(draggable)
    .minDistance(6)
    .onBegin(press)
    .onStart(() => {
      held.value = 1;
      far.value = 0;
      startX.value = x.value;
      startY.value = y.value;
      scheduleOnRN(setHolding, true);
    })
    .onUpdate((event) => {
      x.value = startX.value + event.translationX;
      y.value = startY.value + event.translationY;
      const lean = Math.max(-20, Math.min(20, event.velocityX * 0.016));
      tilt.value += (lean - tilt.value) * 0.2;
      rot.value += (0 - rot.value) * 0.12;
      const away = y.value < liftY ? 1 : 0;
      if (away !== far.value) {
        far.value = away;
        scheduleOnRN(onLift, away ? id : null);
      }
    })
    .onEnd(() => {
      held.value = 0;
      scheduleOnRN(setHolding, false);
      if (playable && y.value < playY) {
        scheduleOnRN(onPlay, id);
        return;
      }
      scheduleOnRN(onLift, null);
      x.value = withSpring(homeX.value, HAND);
      y.value = withSpring(homeY.value, HAND);
      rot.value = withSpring(homeRot.value, HAND);
    })
    .onFinalize(() => {
      held.value = 0;
      tilt.value = withSpring(0, POP);
      release();
    });
  const tap = Gesture.Tap()
    .enabled(draggable)
    .maxDuration(450)
    .onBegin(press)
    .onEnd((_event, success) => {
      if (!success) return;
      if (playable) scheduleOnRN(onPlay, id);
      else
        y.value = withSequence(
          withTiming(homeY.value - 10, { duration: 90 }),
          withSpring(homeY.value, POP),
        );
    })
    .onFinalize(release);

  const outer = useAnimatedStyle(() => {
    const resting = lift.value < 0.3 && air.value < 0.05;
    const bump = resting ? jolt(x.value, y.value) : { x: 0, y: 0, hop: 0 };
    const sway = lift.value > 0.9 && held.value === 0 ? Math.sin((clock.value * 5 + order * 0.13) * Math.PI * 2) : 0;
    const height = Math.max(air.value, touch.value * 0.5);
    return {
      zIndex: held.value || touch.value > 0.01 || raised ? 900 : pose.z,
      transform: [
        { translateX: x.value + bump.x },
        { translateY: y.value + bump.y + sway * 1.1 - touch.value * 8 },
        { rotate: `${rot.value + tilt.value + sway * 0.45}deg` },
        { scale: scale.value * (1 + 0.12 * height + 0.05 * bump.hop) },
      ],
    };
  });
  const turn = useAnimatedStyle(() => ({
    transform: [{ scaleX: Math.max(0.03, Math.abs(Math.cos(flip.value * Math.PI))) }],
  }));
  const cast = useAnimatedStyle(() => {
    const height = Math.max(lift.value * 0.85, air.value, touch.value * 0.6);
    const size = Math.max(0.2, scale.value);
    const dx = (x.value - room.lampX.value) / 250;
    const dy = (y.value - room.lampY.value) / 250;
    const wx = dx * (2.5 + 20 * height);
    const wy = dy * (2.5 + 20 * height) + 1.3 + 6 * height;
    const angle = (-(rot.value + tilt.value) * Math.PI) / 180;
    if (lift.value > 0.9 && held.value === 0 && air.value < 0.05)
      return { shadowOffset: { width: -5, height: 2 }, shadowRadius: 9, shadowOpacity: 0.55 };
    return {
      shadowOffset: {
        width: (wx * Math.cos(angle) - wy * Math.sin(angle)) / size,
        height: (wx * Math.sin(angle) + wy * Math.cos(angle)) / size,
      },
      shadowRadius: (1.6 + 12 * height) / size,
      shadowOpacity: 0.62 - 0.26 * height,
    };
  });
  const back = useAnimatedStyle(() => ({ opacity: flip.value < 0.5 ? 1 : 0 }));
  const shade = useAnimatedStyle(() => ({
    opacity: Math.max(dim.value, shadeAt(x.value, y.value) * (1 - Math.min(1, lift.value))),
  }));
  const halo = useAnimatedStyle(() => ({ opacity: glow.value }));
  const radius = cardW * 0.065;

  return (
    <GestureDetector gesture={Gesture.Race(pan, tap)}>
      <Animated.View
        style={[
          styles.card,
          { left: -cardW / 2, top: -cardH / 2, width: cardW, height: cardH },
          outer,
        ]}
        accessible={draggable}
        accessibilityLabel={`Card ${card ?? "hidden"}`}
      >
        <Animated.Image
          source={sprites.glow}
          style={[
            styles.glow,
            { left: -cardW * 0.55, top: -cardH * 0.3, width: cardW * 2.1, height: cardH * 1.6 },
            halo,
          ]}
        />
        <Animated.View style={[styles.fill, turn]}>
          <Animated.View style={[styles.edge, { borderRadius: radius }, cast]} />
          <View style={[styles.face, { borderRadius: radius }]}>
            {card !== null && <Image source={cardFaces[card]} style={styles.fill} />}
            <Animated.Image source={sprites.back} style={[styles.fill, back]} />
            <Image source={sprites.sheen} style={styles.fill} />
            <Animated.View style={[styles.fill, styles.shade, shade]} />
            <Animated.View style={[styles.fill, styles.ring, { borderRadius: radius }, halo]} />
          </View>
          {mode && (
            <Pop style={[styles.token, { left: cardW * 0.25, top: cardH * 0.5 }]}>
              <Image
                source={mode === "high" ? sprites.high : sprites.low}
                style={{ width: cardW * 0.5, height: cardW * 0.5 }}
              />
            </Pop>
          )}
        </Animated.View>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  card: { position: "absolute" },
  fill: { position: "absolute", left: 0, top: 0, width: "100%", height: "100%" },
  glow: { position: "absolute" },
  edge: {
    position: "absolute",
    left: 0,
    top: 1.6,
    width: "100%",
    height: "100%",
    backgroundColor: palette.stock,
    shadowColor: "#000",
  },
  face: {
    position: "absolute",
    left: 0,
    top: 0,
    width: "100%",
    height: "100%",
    overflow: "hidden",
    backgroundColor: palette.cream,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(70, 45, 20, 0.5)",
  },
  shade: { backgroundColor: "#090402" },
  ring: { borderWidth: 3, borderColor: palette.brassLight },
  token: { position: "absolute" },
});
