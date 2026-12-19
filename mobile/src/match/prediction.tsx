import {
  Canvas,
  Circle,
  Group,
  Path,
  RoundedRect,
  Text as Glyph,
  useFont,
  type SkFont,
} from "@shopify/react-native-skia";
import * as Haptics from "expo-haptics";
import { useEffect, useMemo, useState } from "react";
import { Image, Pressable, StyleSheet, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  Easing,
  interpolate,
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { colors, ink } from "../theme";
import type { Geometry } from "./layout";
import { sprites } from "./sprites";
import { useStable } from "./stable";

const SIZE = 224;
const STEP = 100;
const HEIGHT = 330;
const SNAP = { damping: 17, stiffness: 190, mass: 0.8 };

type Shared = {
  pos: SharedValue<number>;
  appear: SharedValue<number>;
  jolt: SharedValue<number>;
  pull: SharedValue<number>;
  launch: SharedValue<number>;
  picked: SharedValue<number>;
};

function Numeral({
  value,
  font,
  color,
  blocked,
  centre,
  zoom,
  target,
  shared,
}: {
  value: number;
  font: SkFont;
  color: string;
  blocked: boolean;
  centre: { x: number; y: number };
  zoom: number;
  target: { x: number; y: number };
  shared: Shared;
}) {
  const { pos, appear, jolt, pull, launch, picked } = shared;
  const text = String(value);
  const origin = useMemo(() => {
    const bounds = font.measureText(text);
    return { x: -bounds.x - bounds.width / 2, y: -bounds.y - bounds.height / 2 };
  }, [font, text]);

  const transform = useDerivedValue(() => {
    const offset = value - pos.value;
    const far = Math.abs(offset);
    const near = Math.max(0, 1 - far);
    const chosen = picked.value === value ? launch.value : 0;
    const others = picked.value >= 0 && picked.value !== value ? launch.value : 0;
    const x =
      centre.x +
      Math.sign(offset) *
        zoom *
        interpolate(far, [0, 1, 2, 3, 6], [0, STEP, STEP + 62, STEP + 108, STEP + 200]);
    const y = centre.y + far * far * 5;
    const scale =
      interpolate(far, [0, 1, 2, 3], [1, 0.34, 0.24, 0.2], "clamp") *
      zoom *
      appear.value *
      (1 - others) *
      (1 - 0.86 * chosen);
    return [
      { translateX: x + near * jolt.value * 16 + chosen * (target.x - x) },
      { translateY: y + near * pull.value + chosen * chosen * (target.y - y) },
      { rotate: near * jolt.value * 0.07 + (1 - near) * Math.sign(offset) * 0.06 },
      { scale },
    ];
  });
  const lit = useDerivedValue(() => Math.max(0, 1 - Math.abs(value - pos.value) * 1.6));
  const opacity = useDerivedValue(() =>
    interpolate(Math.abs(value - pos.value), [0, 1, 1.7], [1, 1, 0], "clamp"),
  );

  return (
    <Group transform={transform} opacity={opacity}>
      <Glyph
        text={text}
        font={font}
        x={origin.x}
        y={origin.y + 15}
        color={ink}
        style="stroke"
        strokeWidth={26}
        strokeJoin="round"
      />
      <Glyph
        text={text}
        font={font}
        x={origin.x}
        y={origin.y}
        color={ink}
        style="stroke"
        strokeWidth={26}
        strokeJoin="round"
      />
      <Glyph
        text={text}
        font={font}
        x={origin.x}
        y={origin.y}
        color={blocked ? "#7a69c4" : colors.white}
      />
      {!blocked && (
        <Glyph text={text} font={font} x={origin.x} y={origin.y} color={color} opacity={lit} />
      )}
      {blocked && (
        <Group transform={[{ rotate: -0.42 }]}>
          <RoundedRect x={-104} y={-11} width={208} height={38} r={19} color={ink} />
          <RoundedRect x={-98} y={-17} width={196} height={30} r={15} color={ink} />
          <RoundedRect x={-91} y={-10} width={182} height={16} r={8} color={colors.warn} />
        </Group>
      )}
    </Group>
  );
}

function Chip({
  value,
  x,
  y,
  font,
  color,
  blocked,
  shared,
}: {
  value: number;
  x: number;
  y: number;
  font: SkFont;
  color: string;
  blocked: boolean;
  shared: Shared;
}) {
  const text = String(value);
  const origin = useMemo(() => {
    const bounds = font.measureText(text);
    return { x: -bounds.x - bounds.width / 2, y: -bounds.y - bounds.height / 2 };
  }, [font, text]);
  const near = useDerivedValue(() => Math.max(0, 1 - Math.abs(value - shared.pos.value)));
  const transform = useDerivedValue(() => [
    { translateX: x },
    { translateY: y - near.value * 4 },
    {
      scale: (1 + 0.28 * near.value) * shared.appear.value * (1 - Math.max(0, shared.launch.value)),
    },
  ]);
  return (
    <Group transform={transform}>
      <Circle cx={0} cy={4} r={17} color={ink} />
      <Circle cx={0} cy={0} r={17} color={ink} />
      <Circle cx={0} cy={0} r={13} color={blocked ? colors.socket : colors.violet} />
      <Circle cx={0} cy={0} r={13} color={blocked ? colors.warn : color} opacity={near} />
      <Glyph
        text={text}
        font={font}
        x={origin.x}
        y={origin.y}
        color={blocked ? "#7a69c4" : colors.white}
      />
      <Glyph text={text} font={font} x={origin.x} y={origin.y} color={ink} opacity={near} />
      {blocked && (
        <Path
          path="M-12 12L12 -12"
          style="stroke"
          strokeWidth={5}
          strokeCap="round"
          color={colors.warn}
        />
      )}
    </Group>
  );
}

export function Prediction({
  g,
  count,
  legal,
  initial,
  color,
  onConfirm,
}: {
  g: Geometry;
  count: number;
  legal: number[];
  initial: number;
  color: string;
  onConfirm: (bid: number) => void;
}) {
  const font = useFont(
    require("@expo-google-fonts/lilita-one/400Regular/LilitaOne_400Regular.ttf"),
    SIZE * g.u,
  );
  const small = useFont(
    require("@expo-google-fonts/lilita-one/400Regular/LilitaOne_400Regular.ttf"),
    21 * g.u,
  );
  const [selected, setSelected] = useState(initial);
  const [done, setDone] = useState(false);
  const pos = useSharedValue(Math.min(count, initial + 3));
  const appear = useSharedValue(0);
  const jolt = useSharedValue(0);
  const pull = useSharedValue(0);
  const launch = useSharedValue(0);
  const picked = useSharedValue(-1);
  const start = useSharedValue(0);
  const axis = useSharedValue(0);
  const pressed = useSharedValue(0);
  const hint = useSharedValue(0);
  const shared = useMemo(
    () => ({ pos, appear, jolt, pull, launch, picked }),
    [pos, appear, jolt, pull, launch, picked],
  );
  const zoom = count === 1 ? 0.66 : 1;
  const centre = { x: g.cx, y: HEIGHT / 2 + (count === 1 ? 20 : -16) * g.u };
  const top = g.cy - HEIGHT / 2;
  const me = g.seats[0];
  const target = { x: me.x + 90 * g.u, y: me.y - top };
  const step = STEP * g.u;
  const stripY = HEIGHT / 2 + 106 * g.u;
  const gap = 39 * g.u;
  const open = legal.includes(selected);

  useEffect(() => {
    appear.set(withSpring(1, { duration: 520, dampingRatio: 0.55 }));
    pos.set(withDelay(80, withSpring(initial, { damping: 13, stiffness: 120, mass: 0.9 })));
    hint.set(
      withDelay(
        900,
        withSequence(
          withTiming(1, { duration: 300, easing: Easing.out(Easing.quad) }),
          withTiming(0, { duration: 300, easing: Easing.in(Easing.quad) }),
          withTiming(1, { duration: 300, easing: Easing.out(Easing.quad) }),
          withTiming(0, { duration: 300, easing: Easing.in(Easing.quad) }),
        ),
      ),
    );
  }, [appear, pos, hint, initial]);

  const tick = (value: number) => {
    setSelected(value);
    Haptics.selectionAsync();
  };
  useAnimatedReaction(
    () => Math.max(0, Math.min(count, Math.round(pos.value))),
    (value, before) => {
      if (before !== null && value !== before) runOnJS(tick)(value);
    },
  );

  const confirm = useStable((value: number) => {
    if (done) return;
    if (!legal.includes(value)) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      jolt.set(
        withSequence(
          withTiming(1, { duration: 50 }),
          withTiming(-1, { duration: 80 }),
          withTiming(0.7, { duration: 70 }),
          withTiming(-0.4, { duration: 60 }),
          withTiming(0, { duration: 50 }),
        ),
      );
      pull.set(withSpring(0, SNAP));
      return;
    }
    setDone(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    picked.set(value);
    pos.set(withSpring(value, SNAP));
    pull.set(withSpring(0, SNAP));
    launch.set(
      withSequence(
        withTiming(-0.12, { duration: 110, easing: Easing.out(Easing.quad) }),
        withTiming(1, { duration: 330, easing: Easing.in(Easing.quad) }),
      ),
    );
    setTimeout(() => onConfirm(value), 430);
  });

  const gesture = useMemo(() => {
    const pan = Gesture.Pan()
      .minDistance(6)
      .onStart(() => {
        start.set(pos.get());
        axis.set(0);
      })
      .onUpdate((event) => {
        if (axis.get() === 0)
          axis.set(
            event.translationY < 0 && -event.translationY > Math.abs(event.translationX) * 1.3
              ? 2
              : 1,
          );
        if (axis.get() === 1) {
          const raw = start.get() - event.translationX / step;
          pos.set(raw < 0 ? raw * 0.35 : raw > count ? count + (raw - count) * 0.35 : raw);
        } else pull.set(Math.min(0, event.translationY * 0.7));
      })
      .onEnd((event) => {
        if (axis.get() === 2) {
          if (event.translationY < -46 || event.velocityY < -700)
            runOnJS(confirm)(Math.max(0, Math.min(count, Math.round(pos.get()))));
          else pull.set(withSpring(0, SNAP));
          return;
        }
        const thrown = pos.get() - (event.velocityX * 0.16) / step;
        const to = Math.max(0, Math.min(count, Math.round(thrown)));
        pos.set(withSpring(to, { ...SNAP, velocity: -event.velocityX / step }));
      });
    const tap = Gesture.Tap().onEnd((event) => {
      if (event.y > stripY - gap / 2) {
        const index = Math.round((event.x - g.cx) / gap + count / 2);
        if (index >= 0 && index <= count) pos.set(withSpring(index, SNAP));
        return;
      }
      const side = Math.round((event.x - g.cx) / step);
      if (side === 0) return;
      const to = Math.max(0, Math.min(count, Math.round(pos.get()) + Math.sign(side)));
      pos.set(withSpring(to, SNAP));
    });
    return Gesture.Race(pan, tap);
  }, [count, step, g.cx, stripY, gap, pos, start, axis, pull, confirm]);

  const chevron = useDerivedValue(() => [
    { translateX: g.cx },
    { translateY: centre.y - 115 * zoom * g.u - hint.value * 10 + pull.value * 0.3 },
    { scale: appear.value * (1 - launch.value) },
  ]);
  const button = useAnimatedStyle(() => ({
    transform: [
      { translateX: jolt.value * 10 },
      { translateY: pressed.value * 6 },
      { scale: appear.value * (1 - Math.max(0, launch.value)) },
    ],
  }));
  const shade = useAnimatedStyle(() => ({
    transform: [
      { translateX: jolt.value * 10 },
      { translateY: 8 },
      { scale: appear.value * (1 - Math.max(0, launch.value)) },
    ],
  }));

  if (!font || !small) return null;
  const numbers = Array.from({ length: count + 1 }, (_, value) => value);
  const wide = 208 * g.u;
  const tall = 64 * g.u;

  return (
    <>
      <GestureDetector gesture={gesture}>
        <View style={[styles.stage, { top, height: HEIGHT }]}>
          <Canvas style={StyleSheet.absoluteFill}>
            <Group transform={chevron}>
              <Path
                path="M-20 8L0 -8L20 8"
                style="stroke"
                strokeWidth={13}
                strokeCap="round"
                strokeJoin="round"
                color={ink}
              />
              <Path
                path="M-20 8L0 -8L20 8"
                style="stroke"
                strokeWidth={6}
                strokeCap="round"
                strokeJoin="round"
                color={colors.white}
              />
            </Group>
            {numbers.map((value) => (
              <Numeral
                key={value}
                value={value}
                font={font}
                color={color}
                blocked={!legal.includes(value)}
                centre={centre}
                zoom={zoom}
                target={target}
                shared={shared}
              />
            ))}
            {numbers.map((value) => (
              <Chip
                key={value}
                value={value}
                x={g.cx + (value - count / 2) * gap}
                y={stripY}
                font={small}
                color={color}
                blocked={!legal.includes(value)}
                shared={shared}
              />
            ))}
          </Canvas>
        </View>
      </GestureDetector>
      <Animated.View
        style={[
          styles.shade,
          { left: g.cx - wide / 2, top: g.buttonY - tall / 2, width: wide, height: tall },
          { borderRadius: tall * 0.36 },
          shade,
        ]}
      />
      <Animated.View
        style={[
          styles.button,
          { left: g.cx - wide / 2, top: g.buttonY - tall / 2, width: wide, height: tall },
          { borderRadius: tall * 0.36, backgroundColor: open ? color : "#7a69c4" },
          button,
        ]}
      >
        <Pressable
          style={styles.press}
          onPressIn={() => {
            pressed.set(withTiming(1, { duration: 50 }));
          }}
          onPressOut={() => {
            pressed.set(withSpring(0, { duration: 260, dampingRatio: 0.5 }));
          }}
          onPress={() => confirm(selected)}
          accessibilityRole="button"
          accessibilityLabel={`Predict ${selected}`}
        >
          <Image
            source={{ uri: open ? sprites.check : sprites.cross }}
            style={{ width: tall * 0.86, height: tall * 0.86 }}
          />
        </Pressable>
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  stage: { position: "absolute", left: 0, right: 0 },
  shade: { position: "absolute", backgroundColor: ink },
  button: { position: "absolute", borderWidth: 4, borderColor: ink },
  press: { flex: 1, alignItems: "center", justifyContent: "center" },
});
