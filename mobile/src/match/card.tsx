import { memo, useEffect, useMemo, useRef } from "react";
import { StyleSheet, View } from "react-native";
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
} from "react-native-reanimated";
import { cardFaces } from "../assets";
import { ink, smooth } from "../theme";
import type { Fx } from "./fx";
import { reaches } from "./intent";
import type { Pose, Spawn } from "./layout";
import { DEAL_FLY_MS } from "./scene";
import { popIn } from "./pop";
import { sprites } from "./sprites";
import { TUNING } from "./tuning";
import { box } from "../ui/box";
import { cardShape, cardStyles } from "../ui/card-face";

const FLY_MS = TUNING.flightMs;
const FLY = { duration: FLY_MS, easing: Easing.bezier(0.3, 0, 0.2, 1) };
const DEAL = { duration: DEAL_FLY_MS, easing: Easing.bezier(0.3, 0, 0.2, 1) };
const HAND = { duration: 420, dampingRatio: 0.68 };
const POP = { duration: 380, dampingRatio: 0.5 };
const WOBBLE = { duration: 460, dampingRatio: 0.38 };
const SWEEP = { duration: 360, easing: Easing.in(Easing.back(1.4)) };
const SWEEP_SOFT = { duration: 360, easing: Easing.in(Easing.quad) };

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
  hand: boolean;
  peek: boolean;
  ready: boolean;
  hidden?: boolean;
  line: number;
  onTap: (card: number | null) => void;
  onDrop: (card: number | null) => void;
  onHold: (card: number | null) => void;
  onOut: (out: boolean) => void;
  onLand: (seat: number) => void;
};

const POSE = [
  "x",
  "y",
  "rot",
  "scale",
  "face",
  "z",
  "lift",
  "glow",
  "dim",
  "gone",
  "delay",
  "kind",
] as const;

function same(before: Props, after: Props) {
  return (
    before.card === after.card &&
    before.width === after.width &&
    before.height === after.height &&
    before.seat === after.seat &&
    before.color === after.color &&
    before.mode === after.mode &&
    before.fx === after.fx &&
    before.hand === after.hand &&
    before.peek === after.peek &&
    before.ready === after.ready &&
    before.hidden === after.hidden &&
    before.line === after.line &&
    before.onTap === after.onTap &&
    before.onDrop === after.onDrop &&
    before.onHold === after.onHold &&
    before.onOut === after.onOut &&
    before.onLand === after.onLand &&
    POSE.every((key) => before.pose[key] === after.pose[key])
  );
}

function hop(up: number, down: number) {
  return withSequence(
    withTiming(1, { duration: up, easing: Easing.out(Easing.quad) }),
    withTiming(0, { duration: down, easing: Easing.in(Easing.quad) }),
  );
}

function squash(flight: number, power: number) {
  return withSequence(
    withTiming(0.8 * power, { duration: 90 }),
    withDelay(flight - 190, withTiming(-0.9 * power, { duration: 80 })),
    withSpring(0, WOBBLE),
  );
}

export const Card = memo(function Card({
  card,
  width,
  height,
  pose,
  spawn,
  seat,
  color,
  mode,
  fx,
  hand,
  peek,
  ready,
  hidden = false,
  line,
  onTap,
  onDrop,
  onHold,
  onOut,
  onLand,
}: Props) {
  const dealt = pose.kind === "deal";
  const { thick, radius, edge, rim } = cardShape(width);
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
  const live = useSharedValue(ready);
  const out = useSharedValue(false);
  const first = useRef(true);
  const last = useRef<Pose["kind"] | null>(null);
  const { kind, delay, gone, face } = pose;
  const [toX, toY, toRot, toScale] = [pose.x, pose.y, pose.rot, pose.scale];
  const [toLift, toGlow, toDim] = [pose.lift, pose.glow, pose.dim];

  useEffect(() => {
    const fresh = first.current;
    first.current = false;
    const back = last.current === "peek";
    last.current = kind;
    const timers: ReturnType<typeof setTimeout>[] = [];
    if (kind === "deal" && fresh) {
      born.set(withSpring(1, POP));
      x.set(withDelay(delay, withTiming(toX, DEAL)));
      y.set(withDelay(delay, withTiming(toY, DEAL)));
      rot.set(withDelay(delay, withTiming(toRot, DEAL)));
      scale.set(withDelay(delay, withTiming(toScale, DEAL)));
      arc.set(withDelay(delay, hop(210, 250)));
      sq.set(withDelay(delay, squash(DEAL_FLY_MS, 1)));
      flip.set(withDelay(delay + 170, withTiming(face ? 1 : 0, { duration: 230 })));
      if (gone) {
        fade.set(withDelay(delay + DEAL_FLY_MS - 70, withTiming(0, { duration: 70 })));
        timers.push(setTimeout(() => fx.poke(seat), delay + DEAL_FLY_MS - 60));
      }
    } else if (kind === "play" && !back) {
      fx.streak(seat, x.get(), y.get(), toX, toY, FLY_MS);
      x.set(withTiming(toX, FLY));
      y.set(withTiming(toY, FLY));
      rot.set(withTiming(toRot, { duration: FLY_MS, easing: Easing.out(Easing.cubic) }));
      scale.set(withTiming(toScale, FLY));
      arc.set(hop(190, 240));
      sq.set(squash(FLY_MS, 0.5));
      flip.set(withDelay(50, withTiming(1, { duration: 210 })));
      timers.push(
        setTimeout(() => {
          fx.land(seat, toX, toY);
          onLand(seat);
        }, FLY_MS - TUNING.contactLeadMs),
      );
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
    onLand,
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
    live.set(ready);
  }, [ready, live]);

  const hot = fx.hot;
  useEffect(() => {
    if (hand) return;
    drag.set(withTiming(0, { duration: 160 }));
    tilt.set(withSpring(0, WOBBLE));
    dx.set(withSpring(0, HAND));
    dy.set(withSpring(0, HAND));
    if (!out.get()) return;
    out.set(false);
    hot.set(0);
  }, [hand, drag, tilt, dx, dy, out, hot]);
  const gesture = useMemo(() => {
    const pan = Gesture.Pan()
      .minDistance(TUNING.dragStartPt)
      .onStart(() => {
        drag.set(withTiming(1, { duration: 120 }));
        runOnJS(onHold)(card);
      })
      .onUpdate((event) => {
        dx.set(event.translationX);
        dy.set(event.translationY);
        const lean = Math.max(
          -TUNING.leanMaxDeg,
          Math.min(TUNING.leanMaxDeg, event.velocityX * TUNING.leanDegPerPtPerS),
        );
        tilt.set(tilt.get() + (lean - tilt.get()) * TUNING.leanFollow);
        tilt.set(withDelay(TUNING.leanHoldMs, withSpring(0, WOBBLE)));
        const over = y.get() + event.translationY < line;
        if (over !== out.get()) {
          out.set(over);
          runOnJS(onOut)(over);
        }
        const lit = over && live.get() ? 1 : 0;
        if (lit !== hot.get()) hot.set(lit);
      })
      .onEnd((event, finished) => {
        const over = finished && reaches(y.get() + dy.get(), event.velocityY, line);
        const play = over && live.get();
        drag.set(withTiming(0, { duration: 160 }));
        tilt.set(withSpring(0, WOBBLE));
        out.set(false);
        hot.set(0);
        if (play) {
          x.set(x.get() + dx.get());
          y.set(y.get() + dy.get());
          dx.set(0);
          dy.set(0);
          runOnJS(onDrop)(card);
        } else {
          if (over) runOnJS(onDrop)(card);
          else if (finished && Math.hypot(dx.get(), dy.get()) < TUNING.dragTapPt)
            runOnJS(onTap)(card);
          dx.set(withSpring(0, HAND));
          dy.set(withSpring(0, HAND));
          runOnJS(onHold)(null);
        }
      });
    const tap = Gesture.Tap()
      .maxDuration(600)
      .shouldCancelWhenOutside(false)
      .onBegin(() => {
        press.set(withTiming(1, { duration: 70 }));
      })
      .onEnd(() => {
        runOnJS(onTap)(card);
      })
      .onFinalize(() => {
        press.set(withTiming(0, { duration: 180 }));
      });
    return hand ? Gesture.Race(pan, tap) : tap;
  }, [
    card,
    hand,
    line,
    hot,
    live,
    out,
    onTap,
    onDrop,
    onHold,
    onOut,
    x,
    y,
    dx,
    dy,
    tilt,
    drag,
    press,
  ]);

  const outer = useAnimatedStyle(() => {
    const away = hand ? fx.menu.value : 0;
    const raise = Math.max(lift.value, arc.value, drag.value, press.value * 0.7);
    return {
      opacity: fade.value * (1 - away),
      transform: [
        { translateX: x.value + dx.value },
        {
          translateY:
            y.value + dy.value - arc.value * 22 - press.value * 12 + away * TUNING.menuShiftPt,
        },
        { scale: scale.value * born.value * (1 + 0.1 * raise) },
      ],
    };
  });
  const turn = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rot.value * (1 - drag.value) + tilt.value}deg` }],
  }));
  const shadow = useAnimatedStyle(() => {
    const raise = Math.max(lift.value, arc.value, drag.value, press.value * 0.7);
    return {
      opacity: 0.6 - 0.28 * raise,
      transform: [
        { translateX: (2 + 6 * raise) * thick },
        { translateY: (5 + 20 * raise) * thick },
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
  const rear = useAnimatedStyle(() => ({ opacity: flip.value < 0.5 ? 1 : 0 }));
  const shade = useAnimatedStyle(() => ({ opacity: dim.value * 0.5 }));
  const ring = useAnimatedStyle(() => ({ opacity: glow.value }));

  const frame = { left: -width / 2, top: -height / 2, width, height };

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View
        style={[box.abs, frame, { zIndex: pose.z }, outer]}
        pointerEvents={(hand || peek) && !hidden ? "box-none" : "none"}
      >
        <Animated.View
          style={[styles.fill, styles.shade, { borderRadius: radius }, shadow]}
          pointerEvents="none"
        />
        <Animated.View style={[styles.fill, turn]}>
          <Animated.View style={[styles.fill, { borderRadius: radius }, body]}>
            <Animated.View
              style={[
                styles.ring,
                {
                  left: -6 * thick,
                  top: -6 * thick,
                  right: -6 * thick,
                  bottom: -6 * thick,
                  borderRadius: radius + 6 * thick,
                  backgroundColor: color,
                },
                ring,
              ]}
              pointerEvents="none"
            />
            <View style={[cardStyles.edge, { padding: edge, borderRadius: radius }]}>
              <View style={[cardStyles.paper, { borderRadius: radius - edge }]}>
                <View style={[box.grow, { margin: rim }]}>
                  <Animated.Image source={{ uri: sprites.back }} style={[styles.fill, rear]} />
                  {card !== null && (
                    <Animated.Image
                      source={cardFaces[card]}
                      fadeDuration={0}
                      style={[styles.fill, front]}
                    />
                  )}
                </View>
                <Animated.View
                  style={[styles.fill, styles.shade, { borderRadius: radius - edge }, shade]}
                />
              </View>
            </View>
            {mode && (
              <Animated.Image
                entering={popIn()}
                source={{ uri: mode === "high" ? sprites.high : sprites.low }}
                style={[styles.mode, { width: width * 0.5, height: width * 0.5 }]}
              />
            )}
          </Animated.View>
        </Animated.View>
      </Animated.View>
    </GestureDetector>
  );
}, same);

const styles = StyleSheet.create({
  fill: { position: "absolute", left: 0, top: 0, width: "100%", height: "100%" },
  shade: { backgroundColor: ink, ...smooth },
  ring: { position: "absolute", ...smooth },
  mode: { position: "absolute", right: "-7%", top: "-5%" },
});
