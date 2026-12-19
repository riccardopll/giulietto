import { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { Socket, StampTool } from "./ink";
import type { Geometry } from "./layout";

const EASE = Easing.bezier(0.3, 0, 0.2, 1);
const SETTLE = { duration: 480, dampingRatio: 0.55 };
const FLIGHT_MS = 360;
const PRESS_MS = 110;

type Spot = { x: number; y: number; size: number };

function rackSpots(g: Geometry, count: number): Spot[] {
  if (count <= 2) {
    const size = 88;
    return Array.from({ length: count + 1 }, (_, index) => ({
      x: g.cx + (index - count / 2) * (size + 14),
      y: g.cy,
      size,
    }));
  }
  const size = [0, 0, 0, 86, 84, 80, 76][count];
  const ring = count === 3 ? 92 : 99;
  return Array.from({ length: count + 1 }, (_, index) => {
    if (index === 0) return { x: g.cx, y: g.cy, size };
    const angle = (-90 + ((index - 1) * 360) / count) * (Math.PI / 180);
    return { x: g.cx + Math.cos(angle) * ring, y: g.cy + Math.sin(angle) * ring, size };
  });
}

function Stamp({
  label,
  spot,
  target,
  press,
  index,
  open,
  picked,
  onPick,
  onSlam,
  onDone,
}: {
  label: number | "high" | "low";
  spot: Spot;
  target: { x: number; y: number };
  press: number;
  index: number;
  open: boolean;
  picked: SharedValue<number>;
  onPick: (index: number) => void;
  onSlam: (index: number) => void;
  onDone: () => void;
}) {
  const x = useSharedValue(spot.x);
  const y = useSharedValue(spot.y - 26);
  const scale = useSharedValue(1.4);
  const shown = useSharedValue(0);
  const lift = useSharedValue(1);
  const turn = useSharedValue(((index * 37) % 13) - 6);
  const shake = useSharedValue(0);
  const rest = ((index * 37) % 13) - 6;

  useEffect(() => {
    const wait = 60 + index * 55;
    shown.set(withDelay(wait, withTiming(1, { duration: 120 })));
    y.set(withDelay(wait, withTiming(spot.y, { duration: 240, easing: Easing.in(Easing.quad) })));
    scale.set(
      withDelay(
        wait,
        withSequence(
          withTiming(0.95, { duration: 240, easing: Easing.in(Easing.quad) }),
          withSpring(1, SETTLE),
        ),
      ),
    );
    lift.set(withDelay(wait, withTiming(0, { duration: 240, easing: Easing.in(Easing.quad) })));
  }, [shown, y, scale, lift, index, spot.y]);

  useAnimatedReaction(
    () => picked.value,
    (value, before) => {
      if (value < 0 || value === before || value === index) return;
      const wait = Math.abs(value - index) * 35;
      shown.set(withDelay(wait, withTiming(0, { duration: 200 })));
      scale.set(
        withDelay(wait, withTiming(0.7, { duration: 220, easing: Easing.in(Easing.quad) })),
      );
    },
  );

  const gesture = useMemo(() => {
    const choose = () => {
      "worklet";
      if (picked.value >= 0) return;
      picked.set(index);
      runOnJS(onPick)(index);
      lift.set(
        withSequence(
          withTiming(1, { duration: FLIGHT_MS * 0.5, easing: Easing.out(Easing.quad) }),
          withDelay(FLIGHT_MS * 0.5 - 40, withTiming(0, { duration: PRESS_MS })),
          withDelay(90, withTiming(1, { duration: 260 })),
        ),
      );
      x.set(withTiming(target.x, { duration: FLIGHT_MS, easing: EASE }));
      y.set(
        withSequence(
          withTiming(target.y, { duration: FLIGHT_MS, easing: Easing.bezier(0.3, -0.5, 0.4, 1) }),
          withDelay(
            PRESS_MS + 90,
            withTiming(target.y - 26, { duration: 260, easing: Easing.out(Easing.quad) }),
          ),
        ),
      );
      turn.set(withTiming(rest * 0.4, { duration: FLIGHT_MS }));
      scale.set(
        withSequence(
          withTiming(1.42, { duration: FLIGHT_MS, easing: Easing.out(Easing.quad) }),
          withTiming(press, { duration: PRESS_MS, easing: Easing.in(Easing.cubic) }, (done) => {
            if (done) runOnJS(onSlam)(index);
          }),
          withTiming(press * 1.03, { duration: 90 }),
          withTiming(press * 1.4, { duration: 260, easing: Easing.out(Easing.quad) }),
        ),
      );
      shown.set(
        withDelay(
          FLIGHT_MS + PRESS_MS + 150,
          withTiming(0, { duration: 200 }, (done) => {
            if (done) runOnJS(onDone)();
          }),
        ),
      );
    };
    const pan = Gesture.Pan()
      .enabled(open)
      .minDistance(6)
      .onStart(() => {
        if (picked.value >= 0) return;
        lift.set(withTiming(0.7, { duration: 120 }));
        scale.set(withSpring(1.2, SETTLE));
      })
      .onUpdate((event) => {
        if (picked.value >= 0) return;
        x.set(spot.x + event.translationX);
        y.set(spot.y + event.translationY);
        turn.set(rest + Math.max(-14, Math.min(14, event.velocityX * 0.012)));
      })
      .onEnd((event) => {
        if (picked.value >= 0) return;
        if (Math.hypot(event.translationX, event.translationY) > 44) return choose();
        x.set(withSpring(spot.x, SETTLE));
        y.set(withSpring(spot.y, SETTLE));
        scale.set(withSpring(1, SETTLE));
        turn.set(withSpring(rest, SETTLE));
        lift.set(withTiming(0, { duration: 200 }));
      });
    const tap = Gesture.Tap()
      .maxDuration(600)
      .onBegin(() => {
        if (open && picked.value < 0) scale.set(withTiming(1.08, { duration: 70 }));
      })
      .onEnd((_event, success) => {
        if (!success) return;
        if (open) return choose();
        shake.set(
          withSequence(
            withTiming(1, { duration: 50 }),
            withTiming(-1, { duration: 80 }),
            withSpring(0, { duration: 420, dampingRatio: 0.3 }),
          ),
        );
      })
      .onFinalize((_event, success) => {
        if (!success && open && picked.value < 0) scale.set(withSpring(1, SETTLE));
      });
    return Gesture.Race(pan, tap);
  }, [
    open,
    index,
    spot,
    target,
    press,
    rest,
    picked,
    onPick,
    onSlam,
    onDone,
    x,
    y,
    scale,
    shown,
    lift,
    turn,
    shake,
  ]);

  const style = useAnimatedStyle(() => ({
    opacity: shown.value,
    zIndex: picked.value === index || lift.value > 0.3 ? 2020 : 2001,
    transform: [
      { translateX: x.value + shake.value * 5 },
      { translateY: y.value - lift.value * 10 },
      { rotate: `${turn.value + shake.value * 4}deg` },
      { scale: scale.value },
    ],
  }));

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View
        style={[
          styles.stamp,
          { left: -spot.size / 2, top: -spot.size / 2, width: spot.size, height: spot.size },
          style,
        ]}
      >
        {open ? (
          <StampTool size={spot.size} label={label} lift={lift} />
        ) : (
          <Socket size={spot.size} label={label as number} />
        )}
      </Animated.View>
    </GestureDetector>
  );
}

export function Rack({
  g,
  count,
  legal,
  onPick,
  onSlam,
  onDone,
}: {
  g: Geometry;
  count: number;
  legal: number[];
  onPick: (bid: number) => void;
  onSlam: (bid: number) => void;
  onDone: () => void;
}) {
  const [open] = useState(legal);
  const picked = useSharedValue(-1);
  const spots = useMemo(() => rackSpots(g, count), [g, count]);
  const target = g.seats[0].stamp;
  return (
    <>
      {spots.map((spot, index) => (
        <Stamp
          key={index}
          label={index}
          spot={spot}
          target={target}
          press={(target.size / spot.size) * 1.1}
          index={index}
          open={open.includes(index)}
          picked={picked}
          onPick={onPick}
          onSlam={onSlam}
          onDone={onDone}
        />
      ))}
    </>
  );
}

export function AceChoice({
  g,
  onChoose,
  onCancel,
}: {
  g: Geometry;
  onChoose: (mode: "high" | "low") => void;
  onCancel: () => void;
}) {
  const picked = useSharedValue(-1);
  const size = 84;
  const y = g.cy + 8;
  const reach = (g.card.w * 0.84) / 2 + size / 2 + 16;
  const target = { x: g.cx, y: y + g.card.h * 0.84 * 0.21 };
  const modes = ["low", "high"] as const;
  const noop = () => {};
  return (
    <>
      <Pressable style={styles.fill} onPress={onCancel} accessibilityLabel="Take the ace back" />
      {modes.map((mode, index) => (
        <Stamp
          key={mode}
          label={mode}
          spot={{ x: g.cx + (index ? reach : -reach), y, size }}
          target={target}
          press={0.8}
          index={index}
          open
          picked={picked}
          onPick={noop}
          onSlam={(which) => onChoose(modes[which])}
          onDone={noop}
        />
      ))}
    </>
  );
}

export function Slam({
  x,
  y,
  size,
  label,
  tint,
  delay = 0,
  onHit,
}: {
  x: number;
  y: number;
  size: number;
  label: number | "tick";
  tint?: string;
  delay?: number;
  onHit: () => void;
}) {
  const drop = useSharedValue(0);
  const shown = useSharedValue(0);
  const lift = useSharedValue(1);
  const [done, setDone] = useState(false);
  useEffect(() => {
    shown.set(
      withDelay(
        delay,
        withSequence(
          withTiming(1, { duration: 90 }),
          withDelay(
            260,
            withTiming(0, { duration: 220 }, (finished) => {
              if (finished) runOnJS(setDone)(true);
            }),
          ),
        ),
      ),
    );
    drop.set(
      withDelay(
        delay,
        withSequence(
          withTiming(1, { duration: 190, easing: Easing.in(Easing.cubic) }, (finished) => {
            if (finished) runOnJS(onHit)();
          }),
          withDelay(90, withTiming(2, { duration: 280, easing: Easing.out(Easing.quad) })),
        ),
      ),
    );
    lift.set(
      withDelay(
        delay,
        withSequence(
          withTiming(0, { duration: 190, easing: Easing.in(Easing.cubic) }),
          withDelay(90, withTiming(1, { duration: 280 })),
        ),
      ),
    );
  }, [drop, shown, lift, delay, onHit]);
  const style = useAnimatedStyle(() => {
    const away = Math.abs(1 - drop.value);
    return {
      opacity: shown.value,
      transform: [
        { translateX: x - away * 10 },
        { translateY: y - away * 20 },
        { rotate: `${-8 + away * 10}deg` },
        { scale: 1.02 + away * 0.5 },
      ],
    };
  });
  if (done) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.stamp, { left: -size / 2, top: -size / 2, width: size, height: size }, style]}
    >
      <StampTool size={size} label={label} tint={tint} lift={lift} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  stamp: { position: "absolute", zIndex: 2001 },
  fill: { position: "absolute", left: 0, top: 0, right: 0, bottom: 0, zIndex: 1500 },
});
