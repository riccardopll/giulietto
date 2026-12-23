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
import { memo, useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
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
import { ambient, nudge } from "../clock";
import { t } from "../strings";
import { colors, ink } from "../theme";
import { box } from "../ui/box";
import { Tap } from "../ui/tap";
import { Outlined } from "../ui/text";
import type { Fx } from "./fx";
import type { Geometry } from "./layout";
import { useStable } from "./stable";

const SIZE = 204;
const STEP = 100;
const KEY = 17;
const KEY_GAP = 37;
const ARC = 170;
const AVATAR = 80;
const SNAP = { damping: 17, stiffness: 190, mass: 0.8 };
const BEAT_WAIT = 1.4;

type Shared = {
  pos: SharedValue<number>;
  appear: SharedValue<number>;
  jolt: SharedValue<number>;
  denied: SharedValue<number>;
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
  const { pos, appear, jolt, denied, launch, picked } = shared;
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
    const shake = denied.value < 0 ? near * jolt.value : 0;
    const x =
      centre.x + Math.sign(offset) * zoom * interpolate(far, [0, 1, 2], [0, STEP, STEP + 62]);
    const scale =
      interpolate(far, [0, 1, 2], [1, 0.4, 0.24], "clamp") *
      zoom *
      appear.value *
      (1 - others) *
      (1 - 0.86 * chosen);
    return [
      { translateX: x + shake * 16 + chosen * (target.x - x) },
      { translateY: centre.y + chosen * chosen * (target.y - centre.y) },
      { rotate: shake * 0.07 },
      { scale },
    ];
  });
  const lit = useDerivedValue(() => Math.max(0, 1 - Math.abs(value - pos.value) * 1.6));
  const opacity = useDerivedValue(() =>
    interpolate(Math.abs(value - pos.value), [0, 0.5, 0.95], [1, 0.7, 0], "clamp"),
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
        color={blocked ? colors.muted : colors.white}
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

function Key({
  value,
  x,
  y,
  u,
  font,
  color,
  blocked,
  shared,
}: {
  value: number;
  x: number;
  y: number;
  u: number;
  font: SkFont;
  color: string;
  blocked: boolean;
  shared: Shared;
}) {
  const { pos, appear, jolt, denied, launch } = shared;
  const text = String(value);
  const origin = useMemo(() => {
    const bounds = font.measureText(text);
    return { x: -bounds.x - bounds.width / 2, y: -bounds.y - bounds.height / 2 };
  }, [font, text]);
  const near = useDerivedValue(() => (blocked ? 0 : Math.max(0, 1 - Math.abs(value - pos.value))));
  const transform = useDerivedValue(() => [
    { translateX: x + (denied.value === value ? jolt.value * 5 * u : 0) },
    { translateY: y - near.value * 5 * u },
    {
      scale:
        (1 + 0.22 * near.value) *
        Math.max(0, Math.min(1, appear.value * 1.7 - value * 0.1)) *
        (1 - Math.max(0, launch.value)),
    },
  ]);
  const drop = useDerivedValue(() => 4 * u + near.value * 3 * u);
  const outer = KEY * u;
  const inner = (KEY - 3.5) * u;
  const slash = inner * 0.62;
  return (
    <Group transform={transform}>
      <Circle cx={0} cy={drop} r={outer} color={ink} />
      <Circle cx={0} cy={0} r={outer} color={ink} />
      <Circle cx={0} cy={0} r={inner} color={blocked ? colors.socket : colors.violet} />
      <Circle cx={0} cy={0} r={inner} color={color} opacity={near} />
      <Glyph
        text={text}
        font={font}
        x={origin.x}
        y={origin.y}
        color={blocked ? colors.muted : colors.white}
      />
      <Glyph text={text} font={font} x={origin.x} y={origin.y} color={ink} opacity={near} />
      {blocked && (
        <Path
          path={`M${-slash} ${slash}L${slash} ${-slash}`}
          style="stroke"
          strokeWidth={4.5 * u}
          strokeCap="round"
          color={colors.warn}
        />
      )}
    </Group>
  );
}

export const Prediction = memo(function Prediction({
  g,
  fx,
  count,
  legal,
  only,
  initial,
  color,
  onConfirm,
}: {
  g: Geometry;
  fx: Fx;
  count: number;
  legal: number[];
  only?: number;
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
    20 * g.u,
  );
  const [selected, setSelected] = useState(initial);
  const [done, setDone] = useState(false);
  const pos = useSharedValue(Math.min(count, initial + 2));
  const appear = useSharedValue(0);
  const jolt = useSharedValue(0);
  const denied = useSharedValue(-1);
  const launch = useSharedValue(0);
  const picked = useSharedValue(-1);
  const start = useSharedValue(0);
  const born = useSharedValue(-1);
  const beat = useDerivedValue(() => {
    const at = Math.max(0, Math.min(count, Math.round(pos.value)));
    const idle = !legal.includes(at) || picked.value >= 0 || born.value < 0;
    return idle ? 0 : 0.07 * nudge(ambient.value - born.value);
  });
  const press = useAnimatedStyle(() => ({ transform: [{ scale: 1 - beat.value }] }));
  const shared = useMemo(
    () => ({ pos, appear, jolt, denied, launch, picked }),
    [pos, appear, jolt, denied, launch, picked],
  );
  const blind = count === 1;
  const zoom = blind ? 0.6 : 1;
  const top = g.cy - g.radius;
  const middle = g.radius;
  const centre = useMemo(
    () => ({ x: g.cx, y: middle + (blind ? 14 : -34) * g.u }),
    [g.cx, g.u, middle, blind],
  );
  const me = g.seats[0];
  const target = useMemo(() => ({ x: me.x - 50 * g.u, y: me.y + 16 * g.u - top }), [me, g.u, top]);
  const step = STEP * g.u;
  const reachX = 86 * g.u * zoom;
  const reachY = 96 * g.u * zoom;
  const keys = useMemo(
    () =>
      Array.from({ length: count + 1 }, (_, value) => {
        const angle = ((value - count / 2) * KEY_GAP) / ARC;
        return {
          x: g.cx + Math.sin(angle) * ARC * g.u,
          y: middle + (Math.cos(angle) * ARC - 66) * g.u,
        };
      }),
    [count, g.cx, g.u, middle],
  );

  useEffect(() => {
    appear.set(withSpring(1, { duration: 520, dampingRatio: 0.55 }));
    pos.set(withDelay(80, withSpring(initial, { damping: 13, stiffness: 120, mass: 0.9 })));
    born.set(ambient.get() + BEAT_WAIT);
  }, [appear, pos, born, initial]);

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

  const deny = useStable((value: number) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    denied.set(value);
    jolt.set(
      withSequence(
        withTiming(1, { duration: 50 }),
        withTiming(-1, { duration: 80 }),
        withTiming(0.7, { duration: 70 }),
        withTiming(-0.4, { duration: 60 }),
        withTiming(0, { duration: 50 }),
      ),
    );
  });

  const confirm = useStable((value: number) => {
    if (done) return;
    if (!legal.includes(value) || (only ?? value) !== value) {
      deny(-1);
      return;
    }
    setDone(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    picked.set(value);
    pos.set(withSpring(value, SNAP));
    launch.set(
      withSequence(
        withTiming(-0.12, { duration: 110, easing: Easing.out(Easing.quad) }),
        withTiming(1, { duration: 330, easing: Easing.in(Easing.quad) }),
      ),
    );
    setTimeout(() => onConfirm(value), 430);
  });

  const gesture = useMemo(() => {
    const settle = (raw: number, forward: boolean) => {
      "worklet";
      const to = Math.max(0, Math.min(count, Math.round(raw)));
      if (legal.includes(to)) return to;
      for (let reach = 1; reach <= count; reach++) {
        const first = forward ? to + reach : to - reach;
        const second = forward ? to - reach : to + reach;
        if (legal.includes(first)) return first;
        if (legal.includes(second)) return second;
      }
      return to;
    };
    const pan = Gesture.Pan()
      .activeOffsetX([-8, 8])
      .onStart(() => {
        start.set(pos.get());
      })
      .onUpdate((event) => {
        const raw = start.get() - event.translationX / step;
        pos.set(raw < 0 ? raw * 0.35 : raw > count ? count + (raw - count) * 0.35 : raw);
      })
      .onEnd((event) => {
        const thrown = pos.get() - (event.velocityX * 0.16) / step;
        const to = settle(thrown, thrown >= start.get());
        pos.set(withSpring(to, { ...SNAP, velocity: -event.velocityX / step }));
      });
    const tap = Gesture.Tap().onEnd((event) => {
      let hit = -1;
      let reach = (KEY_GAP / 2 + 6) * (step / STEP);
      for (let value = 0; value < keys.length; value++) {
        const far = Math.hypot(event.x - keys[value].x, event.y - keys[value].y);
        if (far < reach) {
          reach = far;
          hit = value;
        }
      }
      if (hit >= 0) {
        if (legal.includes(hit)) pos.set(withSpring(hit, SNAP));
        else runOnJS(deny)(hit);
        return;
      }
      if (Math.abs(event.x - centre.x) > reachX || Math.abs(event.y - centre.y) > reachY) return;
      runOnJS(confirm)(Math.max(0, Math.min(count, Math.round(pos.get()))));
    });
    return Gesture.Race(pan, tap);
  }, [count, legal, step, keys, centre, reachX, reachY, pos, start, deny, confirm]);

  const hint = useAnimatedStyle(() => ({
    transform: [{ scale: appear.value * (1 - Math.max(0, launch.value)) * (1 - beat.value) }],
  }));

  if (!font || !small) return null;
  const numbers = Array.from({ length: count + 1 }, (_, value) => value);

  return (
    <>
      <GestureDetector gesture={gesture}>
        <View style={[styles.stage, { top, height: g.radius * 2 }]}>
          <Animated.View
            style={[StyleSheet.absoluteFill, { transformOrigin: [centre.x, centre.y, 0] }, press]}
          >
            <Canvas style={StyleSheet.absoluteFill}>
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
            </Canvas>
          </Animated.View>
          <Canvas style={StyleSheet.absoluteFill}>
            {numbers.map((value) => (
              <Key
                key={value}
                value={value}
                x={keys[value].x}
                y={keys[value].y}
                u={g.u}
                font={small}
                color={color}
                blocked={!legal.includes(value)}
                shared={shared}
              />
            ))}
          </Canvas>
          <View
            accessible
            accessibilityRole="button"
            accessibilityLabel={t.table.predict(selected)}
            accessibilityActions={[{ name: "activate" }]}
            onAccessibilityAction={() => confirm(selected)}
            pointerEvents="none"
            style={[
              box.abs,
              {
                left: centre.x - reachX,
                top: centre.y - reachY,
                width: reachX * 2,
                height: reachY * 2,
              },
            ]}
          />
        </View>
      </GestureDetector>
      <Pressable
        accessible={false}
        onPress={() => {
          if (legal.includes(selected)) fx.poke(0);
          confirm(selected);
        }}
        style={[
          box.abs,
          {
            left: me.x - (AVATAR / 2) * g.u,
            top: me.y - (AVATAR / 2) * g.u,
            width: AVATAR * g.u,
            height: AVATAR * g.u,
          },
        ]}
      />
      <Animated.View
        pointerEvents="box-none"
        style={[styles.hint, { top: g.hintY - 22 * g.u, height: 44 * g.u }, hint]}
      >
        <Tap
          label={t.table.tapToConfirm}
          onPress={() => confirm(selected)}
          inner={[styles.tap, { height: 44 * g.u, paddingHorizontal: 12 * g.u }]}
        >
          <Outlined size={20 * g.u} color={colors.white} rim={2.8 * g.u}>
            {t.table.tapToConfirm}
          </Outlined>
        </Tap>
      </Animated.View>
    </>
  );
});

const styles = StyleSheet.create({
  stage: { position: "absolute", left: 0, right: 0 },
  hint: { position: "absolute", left: 0, right: 0, alignItems: "center", justifyContent: "center" },
  tap: { justifyContent: "center" },
});
