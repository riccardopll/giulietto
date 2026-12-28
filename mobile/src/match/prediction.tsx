import * as Haptics from "expo-haptics";
import { memo, useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { t } from "../strings";
import { colors, ink, smooth } from "../theme";
import { box } from "../ui/box";
import { popIn, popOut, PRESS_IN, PRESS_OUT } from "../ui/motion";
import { Txt } from "../ui/text";
import { TimeBar } from "./drain";
import type { Fx } from "./fx";
import type { Geometry } from "./layout";
import { MARKS } from "./seat";
import { TUNING } from "./tuning";

const TALL = 38;
const DROP = 4;
const RIM = 3.5;
const RADIUS = 13;
const GAP = 8;
const SEND_MS = 280;

type State = "open" | "blocked" | "faded" | "sent" | "gone";

function Key({
  value,
  state,
  color,
  u,
  width,
  flight,
  onPick,
}: {
  value: number;
  state: State;
  color: string;
  u: number;
  width: number;
  flight: { x: number; y: number };
  onPick: (value: number) => void;
}) {
  const pressed = useSharedValue(0);
  const shake = useSharedValue(0);
  const sent = useSharedValue(0);
  const gone = useSharedValue(0);
  const blocked = state === "blocked";
  const usable = state === "open";
  const height = TALL * u;
  const drop = DROP * u;
  const shape = { height, borderRadius: RADIUS * u };

  useEffect(() => {
    const leave = { duration: SEND_MS, easing: Easing.in(Easing.quad) };
    sent.set(state === "sent" ? withTiming(1, leave) : 0);
    gone.set(withTiming(state === "gone" ? 1 : 0, { duration: 140 }));
  }, [state, sent, gone]);

  const move = useAnimatedStyle(() => ({
    opacity: (1 - gone.value) * (1 - Math.max(0, sent.value - 0.8) * 5),
    transform: [
      { translateX: shake.value * 5 * u + sent.value * flight.x },
      { translateY: sent.value * flight.y },
      { scale: (1 - 0.15 * gone.value) * (1 - 0.6 * sent.value) },
    ],
  }));
  const sink = useAnimatedStyle(() => ({ transform: [{ translateY: pressed.value * drop }] }));

  const deny = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    shake.set(
      withSequence(
        withTiming(1, { duration: 50 }),
        withTiming(-1, { duration: 80 }),
        withTiming(0.7, { duration: 70 }),
        withTiming(-0.4, { duration: 60 }),
        withTiming(0, { duration: 50 }),
      ),
    );
  };

  return (
    <Animated.View entering={popIn(value * 25)} exiting={popOut()}>
      <Animated.View style={[{ width, height: height + drop }, move]}>
        <Pressable
          style={box.grow}
          hitSlop={{ top: 2 * u, bottom: 2 * u, left: (GAP / 2) * u, right: (GAP / 2) * u }}
          onPressIn={() => usable && pressed.set(withTiming(1, PRESS_IN))}
          onPressOut={() => pressed.set(withSpring(0, PRESS_OUT))}
          onPress={() => (usable ? onPick(value) : deny())}
        >
          <View style={[styles.shade, shape, { top: drop }]} />
          <Animated.View style={[styles.face, shape, { padding: RIM * u }, sink]}>
            <View
              style={[
                box.grow,
                box.middle,
                {
                  borderRadius: (RADIUS - RIM) * u,
                  backgroundColor: usable || state === "sent" ? color : colors.socket,
                },
              ]}
            >
              <Txt size={25 * u} color={usable || state === "sent" ? ink : colors.muted}>
                {value}
              </Txt>
              {blocked && (
                <View
                  style={[styles.slash, { width: 31 * u, height: 4.5 * u, borderRadius: 2.25 * u }]}
                />
              )}
            </View>
          </Animated.View>
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
}

export const Prediction = memo(function Prediction({
  g,
  fx,
  count,
  legal,
  only,
  color,
  hidden,
  onBid,
}: {
  g: Geometry;
  fx: Fx;
  count: number;
  legal: number[];
  only?: number;
  color: string;
  hidden: boolean;
  onBid: (bid: number) => void | Promise<boolean>;
}) {
  const { u } = g;
  const [picked, setPicked] = useState<number | null>(null);
  const row = g.width - 32 * u;
  const width = (row - GAP * u * count) / (count + 1);
  const away = useAnimatedStyle(() => ({
    opacity: 1 - fx.menu.value,
    transform: [{ translateY: fx.menu.value * TUNING.menuShiftPt }],
  }));
  const home = { x: g.rail.x + MARKS * u, y: g.rail.y };

  const pick = (value: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setPicked(value);
    setTimeout(() => {
      void Promise.resolve(onBid(value)).then((sent) => {
        if (sent === false) setPicked(null);
      });
    }, SEND_MS);
  };
  const stateOf = (value: number): State => {
    if (picked !== null) return picked === value ? "sent" : "gone";
    if (!legal.includes(value)) return "blocked";
    return (only ?? value) === value ? "open" : "faded";
  };

  return (
    <>
      {picked === null && <TimeBar g={g} fx={fx} color={color} label={t.table.howMany} />}
      <Animated.View
        pointerEvents={picked === null && !hidden ? "box-none" : "none"}
        style={[
          box.abs,
          box.row,
          { left: 16 * u, width: row, top: g.keysY - (TALL / 2) * u, gap: GAP * u },
          away,
        ]}
      >
        {Array.from({ length: count + 1 }, (_, value) => (
          <Key
            key={value}
            value={value}
            state={stateOf(value)}
            color={color}
            u={u}
            width={width}
            flight={{
              x: home.x - 16 * u - value * (width + GAP * u) - width / 2,
              y: home.y - g.keysY,
            }}
            onPick={pick}
          />
        ))}
      </Animated.View>
    </>
  );
});

const styles = StyleSheet.create({
  shade: { position: "absolute", left: 0, right: 0, backgroundColor: ink, ...smooth },
  face: { backgroundColor: ink },
  slash: {
    position: "absolute",
    backgroundColor: colors.warn,
    transform: [{ rotate: "-45deg" }],
  },
});
