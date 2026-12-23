import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { isCalm } from "../clock";
import { t } from "../strings";
import { colors, seatColors } from "../theme";
import { box } from "../ui/box";
import { Outlined } from "../ui/text";
import type { Geometry } from "./layout";
import { popIn, popOut } from "./pop";
import { sprites } from "./sprites";

const SHOW_MS = 700;
const SEND_MS = 1700;
const GAP_MS = 80;
const FLY_MS = 620;
const HEART = 92;
export const LIFT = 28;

export function heartLands(seat: number) {
  return SEND_MS + seat * GAP_MS + FLY_MS;
}

export function FlyingHeart({
  seat,
  size,
  x,
  y,
  fromX,
  fromY,
}: {
  seat: number;
  size: number;
  x: number;
  y: number;
  fromX: number;
  fromY: number;
}) {
  const flown = useSharedValue(0);
  useEffect(() => {
    flown.set(
      withDelay(
        SEND_MS + seat * GAP_MS,
        withTiming(1, { duration: FLY_MS, easing: Easing.inOut(Easing.cubic) }),
      ),
    );
  }, [seat, flown]);
  const side = size * 1.2;
  const path = useAnimatedStyle(() => {
    const left = 1 - flown.value;
    return {
      opacity: flown.value > 0 ? 1 : 0,
      transform: [
        { translateX: (fromX - x) * left },
        { translateY: (fromY - y) * left },
        { scale: 1 + 0.9 * Math.sin(flown.value * Math.PI) + 0.4 * left },
      ],
    };
  });
  return (
    <Animated.Image
      source={{ uri: sprites.heart }}
      style={[box.abs, { left: x - side / 2, top: y - side / 2, width: side, height: side }, path]}
    />
  );
}

export function Comeback({ g }: { g: Geometry }) {
  const beat = useSharedValue(1);
  useEffect(() => {
    if (isCalm()) return;
    beat.set(
      withDelay(
        SEND_MS - 160,
        withSequence(
          withTiming(0.84, { duration: 160 }),
          withTiming(1.22, { duration: 110 }),
          withSpring(1, { duration: 520, dampingRatio: 0.4 }),
        ),
      ),
    );
  }, [beat]);
  const pulse = useAnimatedStyle(() => ({ transform: [{ scale: beat.value }] }));
  const size = HEART * g.u;
  return (
    <View
      accessible
      accessibilityLabel={`${t.results.tie}. ${t.results.tieNote}`}
      pointerEvents="none"
      style={[box.abs, styles.centre, { top: g.cy - LIFT * g.u - size / 2 }]}
    >
      <Animated.View entering={popIn(SHOW_MS)} exiting={popOut()}>
        <Animated.Image
          source={{ uri: sprites.heart }}
          style={[{ width: size, height: size }, pulse]}
        />
      </Animated.View>
      <Animated.View
        entering={popIn(SHOW_MS + 120)}
        exiting={popOut()}
        style={[box.column, { width: 226 * g.u }]}
      >
        <Outlined size={23 * g.u} color={seatColors[0]} rim={3 * g.u} fit>
          {t.results.tie}
        </Outlined>
        <Outlined size={17 * g.u} color={colors.white} rim={2.4 * g.u} style={styles.note} fit>
          {t.results.tieNote}
        </Outlined>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  centre: { left: 0, right: 0, alignItems: "center" },
  note: { textTransform: "none" },
});
