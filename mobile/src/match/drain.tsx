import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, {
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";
import { slow } from "../clock";
import { colors, ink, smooth } from "../theme";
import { box } from "../ui/box";
import { Outlined } from "../ui/text";
import type { Fx } from "./fx";
import type { Geometry } from "./layout";
import { popIn, popOut } from "../ui/motion";

const TILT = { rotate: "0.01deg" };

export function Drain({
  fx,
  width,
  height,
  radius,
  rim,
  color,
  children,
  style,
}: {
  fx: Fx;
  width: number;
  height: number;
  radius: number;
  rim: number;
  color: string;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const left = useSharedValue(fx.timer.get());
  useAnimatedReaction(
    () => slow.value,
    () => left.set(fx.timer.get()),
  );
  const round = radius - rim;
  const long = width - rim * 2;
  const reach = long - round * 2;
  const cap = { width: round * 2, top: rim, bottom: rim, borderRadius: round };
  const tint = useAnimatedStyle(() => ({
    backgroundColor: fx.urgent.value ? colors.warn : color,
    opacity: left.value > 0 ? 1 : 0,
  }));
  const end = useAnimatedStyle(() => ({
    transform: [{ translateX: reach * left.value }, TILT],
  }));
  const middle = useAnimatedStyle(() => ({ transform: [{ scaleX: left.value }, TILT] }));
  return (
    <View
      style={[{ width, height, borderRadius: radius, backgroundColor: ink }, box.middle, style]}
    >
      <View style={[styles.well, { inset: rim, borderRadius: round }]} />
      <Animated.View style={[box.abs, smooth, cap, { left: rim }, tint]} />
      <Animated.View style={[box.abs, cap, { left: rim }, tint, end]} />
      <Animated.View
        style={[
          styles.middle,
          { left: rim + round, width: reach, top: rim, bottom: rim },
          tint,
          middle,
        ]}
      />
      {children}
    </View>
  );
}

export function TimeBar({
  g,
  fx,
  color,
  label,
}: {
  g: Geometry;
  fx: Fx;
  color: string;
  label: string;
}) {
  const { u } = g;
  const width = g.width - 32 * u;
  const height = 25 * u;
  return (
    <Animated.View
      entering={popIn()}
      exiting={popOut()}
      pointerEvents="none"
      accessible
      accessibilityLabel={label}
      style={[styles.bar, { left: 16 * u, top: g.barY - height / 2 }]}
    >
      <View style={[styles.shade, { top: 3 * u, height, borderRadius: height / 2 }]} />
      <Drain fx={fx} width={width} height={height} radius={height / 2} rim={3.5 * u} color={color}>
        <Outlined size={17 * u} color={colors.white} rim={2.2 * u} drop={0}>
          {label}
        </Outlined>
      </Drain>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  well: { position: "absolute", backgroundColor: colors.socket, ...smooth },
  middle: { position: "absolute", transformOrigin: "left" },
  shade: { position: "absolute", left: 0, right: 0, backgroundColor: ink },
  bar: { position: "absolute" },
});
