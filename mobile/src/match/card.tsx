import { memo, useEffect, useMemo, useRef } from "react";
import { Image, StyleSheet, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
  ZoomIn,
  type SharedValue,
} from "react-native-reanimated";
import { cardFaces } from "../assets";
import { ink } from "../theme";
import { AceMark } from "./ink";
import type { Geometry, Pose, Spawn } from "./layout";
import { DEAL_FLIGHT_MS } from "./scene";

const EASE_X = Easing.bezier(0.33, 0, 0.25, 1);
const EASE_Y = Easing.bezier(0.3, -0.14, 0.3, 1.16);
const FLOW = { duration: 400, dampingRatio: 0.7 };
const POP = { duration: 340, dampingRatio: 0.5 };
const BACK = { duration: 520, dampingRatio: 0.62 };
const WOBBLE = { duration: 700, dampingRatio: 0.32 };
const FLY_MS = 460;
const SWEEP_MS = 380;

function clamp(value: number, limit: number) {
  "worklet";
  return Math.max(-limit, Math.min(limit, value));
}

type Props = {
  card: number | null;
  mode?: "high" | "low";
  pose: Pose;
  spawn: Spawn;
  g: Geometry;
  back: string;
  mine: boolean;
  fidget: boolean;
  playable: boolean;
  pile: number;
  order: number;
  idle: SharedValue<number>;
  onDrop: (card: number | null, played: boolean) => void;
  onHold: (card: number | null) => void;
};

export const Card = memo(function Card({
  card,
  mode,
  pose,
  spawn,
  g,
  back,
  mine,
  fidget,
  playable,
  pile,
  order,
  idle,
  onDrop,
  onHold,
}: Props) {
  const { w, h } = g.card;
  const x = useSharedValue(spawn.x);
  const y = useSharedValue(spawn.y);
  const rot = useSharedValue(spawn.rot);
  const scale = useSharedValue(spawn.scale);
  const flip = useSharedValue(0);
  const air = useSharedValue(0);
  const arc = useSharedValue(0);
  const spin = useSharedValue(0);
  const thud = useSharedValue(0);
  const lift = useSharedValue(0);
  const dim = useSharedValue(0);
  const fade = useSharedValue(1);
  const sway = useSharedValue(0);
  const dragX = useSharedValue(0);
  const dragY = useSharedValue(0);
  const tiltX = useSharedValue(0);
  const tiltY = useSharedValue(0);
  const tiltZ = useSharedValue(0);
  const touch = useSharedValue(0);
  const grab = useSharedValue(0);
  const layer = useSharedValue(spawn.z);
  const dealt = useRef(false);
  const { zone, move, gone, delay, face } = pose;
  const [toX, toY, toRot, toScale] = [pose.x, pose.y, pose.rot, pose.scale];

  useEffect(() => {
    const first = !dealt.current;
    dealt.current = true;
    const wait = first ? spawn.delay : delay;
    const after = (animation: number) => (wait > 0 ? withDelay(wait, animation) : animation);
    if (first || move === "fly") {
      const ms = first ? DEAL_FLIGHT_MS : FLY_MS;
      x.set(after(withTiming(toX, { duration: ms, easing: EASE_X })));
      y.set(after(withTiming(toY, { duration: ms, easing: first ? EASE_X : EASE_Y })));
      rot.set(after(withTiming(toRot, { duration: ms, easing: EASE_X })));
      scale.set(after(withTiming(toScale, { duration: ms, easing: EASE_X })));
      arc.set(first ? 14 : zone === "ask" ? 10 : 30);
      spin.set(first ? (order % 2 ? 26 : -26) : zone === "ask" ? 0 : mine ? -7 : 16);
      air.set(
        after(
          withSequence(
            withTiming(1, { duration: ms * 0.42, easing: Easing.out(Easing.quad) }),
            withTiming(0, { duration: ms * 0.58, easing: Easing.in(Easing.quad) }),
          ),
        ),
      );
      thud.set(
        withDelay(
          wait + ms - 50,
          withSequence(withTiming(1, { duration: 70 }), withSpring(0, WOBBLE)),
        ),
      );
      return;
    }
    if (move === "sweep") {
      const out = { duration: SWEEP_MS, easing: Easing.in(Easing.cubic) };
      x.set(after(withTiming(toX, { duration: SWEEP_MS, easing: Easing.inOut(Easing.quad) })));
      y.set(after(withTiming(toY, out)));
      rot.set(after(withTiming(toRot, out)));
      scale.set(after(withTiming(toScale, out)));
      return;
    }
    if (move === "gather") {
      const tuck = { duration: 180, easing: Easing.inOut(Easing.quad) };
      x.set(withTiming(toX, tuck));
      y.set(withTiming(toY, tuck));
      rot.set(withTiming(toRot, tuck));
      scale.set(withTiming(toScale, tuck));
      return;
    }
    const spring = move === "pop" ? POP : FLOW;
    x.set(after(withSpring(toX, spring)));
    y.set(after(withSpring(toY, spring)));
    rot.set(after(withSpring(toRot, spring)));
    scale.set(after(withSpring(toScale, spring)));
  }, [
    x,
    y,
    rot,
    scale,
    air,
    arc,
    spin,
    thud,
    toX,
    toY,
    toRot,
    toScale,
    zone,
    move,
    delay,
    spawn.delay,
    order,
    mine,
  ]);

  useEffect(() => {
    const wait =
      dealt.current && flip.get() === 0 && zone !== "trick"
        ? spawn.delay + DEAL_FLIGHT_MS * 0.5
        : 70;
    flip.set(
      withDelay(
        wait,
        withTiming(face ? 1 : 0, { duration: 330, easing: Easing.inOut(Easing.quad) }),
      ),
    );
  }, [flip, face, zone, spawn.delay]);

  useEffect(() => {
    layer.set(
      layer.get() === spawn.z
        ? withDelay(spawn.delay + DEAL_FLIGHT_MS * 0.8, withTiming(pose.z, { duration: 0 }))
        : pose.z,
    );
  }, [layer, pose.z, spawn.z, spawn.delay]);

  useEffect(() => {
    lift.set(withTiming(pose.lift, { duration: 240 }));
    dim.set(withTiming(pose.dim ? 1 : 0, { duration: 240 }));
  }, [lift, dim, pose.lift, pose.dim]);

  useEffect(() => {
    fade.set(gone ? withDelay(delay + SWEEP_MS - 110, withTiming(0, { duration: 110 })) : 1);
  }, [fade, gone, delay]);

  const stacked = useRef(pile);
  useEffect(() => {
    const before = stacked.current;
    stacked.current = pile;
    if (before === 0 || pile <= before) return;
    thud.set(
      withDelay(
        FLY_MS - 70,
        withSequence(withTiming(0.55, { duration: 60 }), withSpring(0, WOBBLE)),
      ),
    );
  }, [thud, pile]);

  useEffect(() => {
    sway.set(
      withTiming(fidget ? 2.6 : mine && zone === "hand" ? (playable ? 1.9 : 1) : 0, {
        duration: 500,
      }),
    );
  }, [sway, fidget, mine, zone, playable]);

  const gesture = useMemo(() => {
    const pan = Gesture.Pan()
      .enabled(mine && zone === "hand")
      .minDistance(5)
      .onBegin(() => {
        touch.set(withTiming(1, { duration: 70 }));
      })
      .onStart(() => {
        grab.set(withTiming(1, { duration: 140 }));
        runOnJS(onHold)(card);
      })
      .onUpdate((event) => {
        dragX.set(event.translationX);
        dragY.set(event.translationY);
        tiltZ.set(tiltZ.get() + (clamp(event.velocityX * 0.013, 17) - tiltZ.get()) * 0.22);
        tiltY.set(tiltY.get() + (clamp(event.velocityX * 0.016, 22) - tiltY.get()) * 0.22);
        tiltX.set(tiltX.get() + (clamp(-event.velocityY * 0.016, 22) - tiltX.get()) * 0.22);
      })
      .onEnd(() => {
        const over = y.value + dragY.value < g.drop;
        if (over && playable) {
          x.set(x.get() + dragX.value);
          y.set(y.get() + dragY.value);
          rot.set(rot.value * 0.25 + tiltZ.value);
          dragX.set(0);
          dragY.set(0);
          tiltZ.set(0);
        } else {
          dragX.set(withSpring(0, BACK));
          dragY.set(withSpring(0, BACK));
          tiltZ.set(withSpring(0, WOBBLE));
        }
        tiltX.set(withSpring(0, WOBBLE));
        tiltY.set(withSpring(0, WOBBLE));
        grab.set(withTiming(0, { duration: 200 }));
        runOnJS(onDrop)(card, over && playable);
      })
      .onFinalize(() => {
        touch.set(withTiming(0, { duration: 220 }));
      });
    const tap = Gesture.Tap()
      .enabled(mine && zone === "hand")
      .maxDuration(450)
      .onEnd((_event, success) => {
        if (!success) return;
        if (playable) runOnJS(onDrop)(card, true);
        else tiltZ.set(withSequence(withTiming(5, { duration: 70 }), withSpring(0, WOBBLE)));
      });
    return Gesture.Race(pan, tap);
  }, [
    mine,
    zone,
    playable,
    card,
    g.drop,
    onDrop,
    onHold,
    x,
    y,
    rot,
    dragX,
    dragY,
    tiltX,
    tiltY,
    tiltZ,
    touch,
    grab,
  ]);

  const outer = useAnimatedStyle(() => {
    const height = Math.max(air.value, lift.value, touch.value * 0.45, grab.value);
    const wave = idle.value * Math.PI * 2 + order * 1.7;
    const flutter = Math.sin(air.value * Math.PI) * spin.value * (1 - air.value * 0.3);
    return {
      opacity: fade.value,
      zIndex: Math.round(layer.value),
      transform: [
        { translateX: x.value + dragX.value },
        {
          translateY:
            y.value +
            dragY.value -
            arc.value * air.value -
            9 * touch.value * (1 - grab.value) +
            Math.cos(wave) * 1.3 * Math.min(2, sway.value),
        },
        {
          rotate: `${
            rot.value * (1 - 0.75 * grab.value) +
            tiltZ.value +
            flutter +
            Math.sin(wave * (sway.value > 1 ? 3 : 1)) * 0.7 * sway.value -
            3.5 * thud.value * (order % 2 ? 1 : -1)
          }deg`,
        },
        { scale: scale.value * (1 + 0.11 * height) * (1 - 0.035 * thud.value) },
      ],
    };
  });
  const body = useAnimatedStyle(() => {
    const height = Math.max(air.value, lift.value, touch.value * 0.45, grab.value);
    const turn = flip.value < 0.5 ? flip.value * 180 : (flip.value - 1) * 180;
    const bend = Math.sin(flip.value * Math.PI);
    const angle = ((rot.value + tiltZ.value) * Math.PI) / 180;
    const dx = 2 + 9 * height + 3 * bend;
    const dy = 3.5 + 17 * height + 5 * bend;
    return {
      shadowOpacity: 0.52 - 0.2 * height,
      shadowRadius: 3 + 13 * height + 4 * bend,
      shadowOffset: {
        width: dx * Math.cos(angle) + dy * Math.sin(angle),
        height: dy * Math.cos(angle) - dx * Math.sin(angle),
      },
      transform: [
        { perspective: 800 },
        { rotateX: `${tiltX.value + 13 * air.value}deg` },
        { rotateY: `${turn + tiltY.value}deg` },
        { skewY: `${bend * 5}deg` },
        { scale: 1 + 0.06 * bend },
      ],
    };
  });
  const front = useAnimatedStyle(() => ({ opacity: flip.value < 0.5 ? 0 : 1 }));
  const shade = useAnimatedStyle(() => ({ opacity: dim.value * 0.3 }));
  const sheen = useAnimatedStyle(() => {
    const bend = Math.sin(flip.value * Math.PI);
    return {
      opacity: Math.min(1, bend * 0.9 + air.value * 0.35 + grab.value * 0.25),
      transform: [{ translateX: (flip.value - 0.5) * w * 1.3 + tiltY.value * 2.4 }],
    };
  });
  const radius = w * 0.07;

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View
        pointerEvents={mine ? "auto" : "none"}
        style={[styles.card, { left: -w / 2, top: -h / 2, width: w, height: h }, outer]}
      >
        <Animated.View style={[styles.body, { borderRadius: radius }, body]}>
          <View style={[styles.edge, { borderRadius: radius }]} />
          <View style={[styles.face, { borderRadius: radius }]}>
            <Image source={{ uri: back }} style={styles.fill} />
            {card !== null && (
              <Animated.Image source={cardFaces[card]} style={[styles.fill, front]} />
            )}
            <Animated.View style={[styles.sheen, sheen]} />
            <Animated.View style={[styles.fill, styles.shade, shade]} />
            {mode && (
              <Animated.View style={styles.mark} entering={ZoomIn.springify().damping(11)}>
                <AceMark mode={mode} size={w * 0.56} />
              </Animated.View>
            )}
          </View>
        </Animated.View>
      </Animated.View>
    </GestureDetector>
  );
});

const styles = StyleSheet.create({
  card: { position: "absolute" },
  fill: { position: "absolute", left: 0, top: 0, width: "100%", height: "100%" },
  body: {
    flex: 1,
    backgroundColor: ink.stock,
    shadowColor: ink.shadow,
  },
  edge: {
    position: "absolute",
    left: 0.6,
    top: 1,
    right: -1.3,
    bottom: -2.1,
    backgroundColor: ink.edge,
    borderWidth: 0.5,
    borderColor: "rgba(70, 48, 20, 0.55)",
  },
  face: {
    flex: 1,
    overflow: "hidden",
    backgroundColor: ink.stock,
    borderWidth: 0.7,
    borderColor: "rgba(84, 60, 28, 0.5)",
  },
  shade: { backgroundColor: "#6b4a1c" },
  sheen: {
    position: "absolute",
    left: "-50%",
    top: 0,
    width: "200%",
    height: "100%",
    backgroundImage:
      "linear-gradient(100deg, rgba(255,250,235,0) 34%, rgba(255,250,235,0.6) 50%, rgba(60,40,10,0.18) 62%, rgba(255,250,235,0) 74%)",
  },
  mark: { position: "absolute", left: 0, right: 0, bottom: "10.5%", alignItems: "center" },
});
