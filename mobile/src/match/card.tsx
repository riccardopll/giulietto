import { memo, useEffect, useMemo } from "react";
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
  ZoomIn,
  type SharedValue,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { cardFaces } from "../assets";
import { colors } from "../theme";
import { TABLE_TILT, type Geometry } from "./geometry";
import type { Pose, Spawn } from "./layout";
import { DEAL_FLIGHT_MS, type CardState } from "./scene";
import { SPRITE, type Sprites } from "./sprites";

const FLOW = { duration: 420, dampingRatio: 0.72 };
const LIFT = { duration: 380, dampingRatio: 0.6 };
const SETTLE = { duration: 520, dampingRatio: 0.5 };
const BACK = { duration: 460, dampingRatio: 0.62 };
const FLY = Easing.bezier(0.4, 0, 0.25, 1);

type Props = {
  card: CardState;
  pose: Pose;
  spawn: Spawn;
  g: Geometry;
  sprites: Sprites;
  own: boolean;
  playable: boolean;
  trick: number;
  clock: SharedValue<number>;
  onTap: (key: string) => void;
  onOut: (key: string | null) => void;
  onDrop: (key: string) => void;
};

export const Card = memo(function Card({
  card,
  pose,
  spawn,
  g,
  sprites,
  own,
  playable,
  trick,
  clock,
  onTap,
  onOut,
  onDrop,
}: Props) {
  const x = useSharedValue(spawn.x);
  const y = useSharedValue(spawn.y);
  const rot = useSharedValue(spawn.rot);
  const scale = useSharedValue(spawn.scale);
  const tilt = useSharedValue(spawn.tilt);
  const flip = useSharedValue(spawn.face ? 1 : 0);
  const lift = useSharedValue(0);
  const arc = useSharedValue(0);
  const bump = useSharedValue(1);
  const glow = useSharedValue(0);
  const dim = useSharedValue(0);
  const alpha = useSharedValue(1);
  const z = useSharedValue(pose.z);
  const press = useSharedValue(0);
  const drag = useSharedValue(0);
  const dx = useSharedValue(0);
  const dy = useSharedValue(0);
  const lean = useSharedValue(0);
  const pitch = useSharedValue(0);
  const over = useSharedValue(false);
  const shove = useSharedValue(0);
  const { key, at, index } = card;
  const { move, delay, face } = pose;
  const [toX, toY, toRot, toScale, toTilt] = [pose.x, pose.y, pose.rot, pose.scale, pose.tilt];
  const [toLift, toGlow, toDim, toAlpha, toZ] = [
    pose.lift,
    pose.glow,
    pose.dim,
    pose.alpha,
    pose.z,
  ];
  const inHand = own && at === "hand";

  useEffect(() => {
    const wait = (animation: number) => (delay > 0 ? withDelay(delay, animation) : animation);
    if (move === "hold") return;
    if (move === "none") {
      x.set(toX);
      y.set(toY);
      rot.set(toRot);
      scale.set(toScale);
      tilt.set(toTilt);
      return;
    }
    if (move === "deal" || move === "play") {
      const duration = move === "deal" ? DEAL_FLIGHT_MS : 450;
      const fly = { duration, easing: FLY };
      x.set(wait(withTiming(toX, fly)));
      y.set(wait(withTiming(toY, fly)));
      rot.set(
        wait(withTiming(toRot, { duration: duration + 40, easing: Easing.out(Easing.cubic) })),
      );
      scale.set(wait(withTiming(toScale, fly)));
      tilt.set(
        wait(withTiming(toTilt, { duration: duration - 60, easing: Easing.inOut(Easing.quad) })),
      );
      arc.set(
        wait(
          withSequence(
            withTiming(1, { duration: duration * 0.42, easing: Easing.out(Easing.quad) }),
            withTiming(0, { duration: duration * 0.58, easing: Easing.in(Easing.quad) }),
          ),
        ),
      );
      bump.set(
        withDelay(
          delay + duration - 30,
          withSequence(withTiming(0.93, { duration: 70 }), withSpring(1, SETTLE)),
        ),
      );
      return;
    }
    if (move === "sweep") {
      const sweep = { duration: 400, easing: Easing.bezier(0.5, 0, 0.7, 0.92) };
      x.set(wait(withTiming(toX, sweep)));
      y.set(wait(withTiming(toY, sweep)));
      rot.set(wait(withTiming(toRot, sweep)));
      tilt.set(wait(withTiming(toTilt, sweep)));
      scale.set(
        wait(
          withSequence(
            withTiming(scale.get() * 1.06, { duration: 90, easing: Easing.out(Easing.quad) }),
            withTiming(toScale, { duration: 310, easing: Easing.inOut(Easing.quad) }),
          ),
        ),
      );
      return;
    }
    const spring = move === "lift" ? LIFT : FLOW;
    x.set(wait(withSpring(toX, spring)));
    y.set(wait(withSpring(toY, spring)));
    rot.set(wait(withSpring(toRot, spring)));
    scale.set(wait(withSpring(toScale, spring)));
    tilt.set(wait(withSpring(toTilt, spring)));
  }, [x, y, rot, scale, tilt, arc, bump, toX, toY, toRot, toScale, toTilt, move, delay]);

  const hit = at === "trick" && index < trick - 1 ? trick : 0;
  useEffect(() => {
    if (!hit) return;
    shove.set(
      withDelay(
        390,
        withSequence(
          withTiming(1, { duration: 70 }),
          withSpring(0, { duration: 700, dampingRatio: 0.35 }),
        ),
      ),
    );
  }, [hit, shove]);

  useEffect(() => {
    flip.set(
      withDelay(
        delay + (move === "play" ? 40 : 0),
        withTiming(face ? 1 : 0, { duration: 360, easing: Easing.inOut(Easing.quad) }),
      ),
    );
  }, [flip, face, delay, move]);

  useEffect(() => {
    lift.set(withSpring(toLift, LIFT));
    glow.set(withTiming(toGlow ? 1 : 0, { duration: 200 }));
    dim.set(withTiming(toDim, { duration: 260 }));
    z.set(toZ);
  }, [lift, glow, dim, z, toLift, toGlow, toDim, toZ]);

  useEffect(() => {
    alpha.set(
      toAlpha === 0 && move === "sweep"
        ? withDelay(delay + 310, withTiming(0, { duration: 90 }))
        : withTiming(toAlpha, { duration: move === "none" ? 0 : 140 }),
    );
  }, [alpha, toAlpha, move, delay]);

  const dropLine = g.oval.cy + g.oval.ry + 34 * g.u;
  const outLine = g.height - g.cardH * 0.86;
  const gesture = useMemo(() => {
    const pan = Gesture.Pan()
      .enabled(inHand)
      .minDistance(5)
      .onBegin(() => {
        press.set(withTiming(1, { duration: 80 }));
      })
      .onStart(() => {
        drag.set(withTiming(1, { duration: 120 }));
      })
      .onChange((event) => {
        dx.set(dx.get() + event.changeX);
        dy.set(dy.get() + event.changeY);
        const tiltZ = Math.max(-18, Math.min(18, event.velocityX * 0.014));
        const tiltX = Math.max(-16, Math.min(16, event.velocityY * 0.012));
        lean.set(lean.get() + (tiltZ - lean.get()) * 0.22);
        pitch.set(pitch.get() + (tiltX - pitch.get()) * 0.22);
        const out = y.get() + dy.get() < outLine;
        if (out !== over.get()) {
          over.set(out);
          scheduleOnRN(onOut, out ? key : null);
        }
      })
      .onEnd(() => {
        const dropped = playable && y.get() + dy.get() < dropLine;
        if (dropped) {
          x.set(x.get() + dx.get());
          y.set(y.get() + dy.get());
          dx.set(0);
          dy.set(0);
          scheduleOnRN(onDrop, key);
        } else {
          dx.set(withSpring(0, BACK));
          dy.set(withSpring(0, BACK));
          if (over.get()) scheduleOnRN(onOut, null);
        }
        over.set(false);
        lean.set(withSpring(0, SETTLE));
        pitch.set(withSpring(0, SETTLE));
      })
      .onFinalize(() => {
        press.set(withTiming(0, { duration: 200 }));
        drag.set(withTiming(0, { duration: 220 }));
      });
    const tap = Gesture.Tap()
      .enabled(inHand)
      .maxDistance(14)
      .onEnd(() => {
        if (playable) scheduleOnRN(onTap, key);
        else bump.set(withSequence(withTiming(1.05, { duration: 90 }), withSpring(1, SETTLE)));
      });
    return Gesture.Exclusive(pan, tap);
  }, [
    inHand,
    playable,
    key,
    dropLine,
    outLine,
    onTap,
    onOut,
    onDrop,
    press,
    drag,
    dx,
    dy,
    lean,
    pitch,
    over,
    x,
    y,
    bump,
  ]);

  const phase = index * 1.7;
  const root = useAnimatedStyle(() => {
    const bob = inHand ? Math.sin(clock.value * 1.5 + phase) * 1.6 * (1 - drag.value) : 0;
    return {
      opacity: alpha.value,
      zIndex: z.value + (drag.value > 0.01 || arc.value > 0.03 ? 600 : 0),
      transform: [{ translateX: x.value + dx.value }, { translateY: y.value + dy.value + bob }],
    };
  });
  const body = useAnimatedStyle(() => {
    const raise = Math.max(lift.value, arc.value, press.value * 0.45, drag.value);
    const turn = flip.value < 0.5 ? flip.value * 180 : (flip.value - 1) * 180;
    return {
      transform: [
        { translateY: -raise * 14 - arc.value * 22 },
        { perspective: 900 },
        { rotateX: `${tilt.value * TABLE_TILT - pitch.value}deg` },
        { rotateZ: `${rot.value + lean.value + shove.value * (index % 2 ? 3.2 : -3.2)}deg` },
        { rotateY: `${turn}deg` },
        { scale: scale.value * (1 + 0.07 * raise) * bump.value },
      ],
    };
  });
  const shadow = useAnimatedStyle(() => {
    const raise = Math.max(lift.value, arc.value, press.value * 0.45, drag.value);
    const flat = tilt.value;
    return {
      opacity: (0.42 - 0.16 * raise) * (0.55 + 0.45 * flat),
      transform: [
        { translateX: ((x.value + dx.value - g.cx) / g.cx) * (4 + raise * 12) },
        { translateY: 3 + raise * (10 + 16 * flat) + (1 - flat) * 5 },
        { perspective: 900 },
        { rotateX: `${flat * TABLE_TILT}deg` },
        { rotateZ: `${rot.value + lean.value}deg` },
        { scale: scale.value * (1 + 0.1 * raise) },
      ],
    };
  });
  const contact = useAnimatedStyle(() => {
    const raise = Math.max(lift.value, arc.value, drag.value);
    return {
      opacity: tilt.value * (1 - raise) * 0.6,
      transform: [
        { translateY: 1.5 },
        { perspective: 900 },
        { rotateX: `${tilt.value * TABLE_TILT}deg` },
        { rotateZ: `${rot.value}deg` },
        { scale: scale.value },
      ],
    };
  });
  const front = useAnimatedStyle(() => ({ opacity: flip.value < 0.5 ? 0 : 1 }));
  const shade = useAnimatedStyle(() => ({ opacity: dim.value }));
  const ring = useAnimatedStyle(() => ({ opacity: glow.value }));
  const gloss = useAnimatedStyle(() => ({
    opacity: 0.55 + drag.value * 0.45,
    transform: [{ translateX: lean.value * 2.2 }, { translateY: pitch.value * 2.2 }],
  }));

  const { cardW: w, cardH: h } = g;
  const radius = w * 0.075;
  const box = { left: -w / 2, top: -h / 2, width: w, height: h };
  const pad = SPRITE.shadowPad;
  const soft = { left: -w / 2 - pad, top: -h / 2 - pad, width: w + pad * 2, height: h + pad * 2 };
  const halo = SPRITE.glowPad;

  return (
    <Animated.View style={[styles.root, root]} pointerEvents="box-none">
      <Animated.Image source={{ uri: sprites.shadow.uri }} style={[styles.ghost, soft, shadow]} />
      <Animated.Image source={{ uri: sprites.contact.uri }} style={[styles.ghost, soft, contact]} />
      <GestureDetector gesture={gesture}>
        <Animated.View
          style={[styles.layer, box, body]}
          accessible={inHand}
          accessibilityRole="button"
          accessibilityLabel={`Card ${card.face ?? "hidden"}`}
        >
          <Animated.Image
            source={{ uri: sprites.glow.uri }}
            style={[
              styles.ghost,
              { left: -halo, top: -halo, width: w + halo * 2, height: h + halo * 2 },
              ring,
            ]}
          />
          <View style={[styles.edge, { borderRadius: radius, top: 2.6 }]} />
          <View style={[styles.face, { borderRadius: radius }]}>
            <Image source={{ uri: sprites.back.uri }} style={styles.fill} />
            {card.face !== null && (
              <Animated.Image source={cardFaces[card.face]} style={[styles.fill, front]} />
            )}
            <Animated.Image source={{ uri: sprites.sheen.uri }} style={[styles.fill, gloss]} />
            <Animated.View style={[styles.fill, styles.shade, shade]} />
            <View style={[styles.fill, styles.rim, { borderRadius: radius }]} />
          </View>
          {card.mode && (
            <Animated.Image
              entering={ZoomIn.springify(480).dampingRatio(0.55).delay(120)}
              source={{ uri: (card.mode === "high" ? sprites.high : sprites.low).uri }}
              style={[
                styles.layer,
                { left: -w * 0.16, top: -w * 0.16, width: w * 0.56, height: w * 0.56 },
              ]}
            />
          )}
        </Animated.View>
      </GestureDetector>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  root: { position: "absolute", left: 0, top: 0, width: 0, height: 0 },
  layer: { position: "absolute" },
  ghost: { position: "absolute", pointerEvents: "none" },
  fill: { position: "absolute", left: 0, top: 0, width: "100%", height: "100%" },
  edge: {
    position: "absolute",
    left: 0,
    width: "100%",
    height: "100%",
    backgroundColor: "#9c8a68",
  },
  face: { flex: 1, overflow: "hidden", backgroundColor: colors.ivory },
  shade: { backgroundColor: colors.night },
  rim: { borderWidth: 1, borderColor: "rgba(84,52,20,0.38)" },
});
