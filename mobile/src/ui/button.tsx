import * as Haptics from "expo-haptics";
import { Image, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { clock } from "../clock";
import { sprites } from "../match/sprites";
import { buttonSize, colors, ink, seatColors } from "../theme";
import { box } from "./box";
import { PRESS_IN, PRESS_OUT } from "./motion";
import { Txt } from "./text";

export function Spinner({ size, speed = 5 }: { size: number; speed?: number }) {
  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${clock.value * speed}rad` }] }));
  return (
    <Animated.Image source={{ uri: sprites.spark }} style={[{ width: size, height: size }, spin]} />
  );
}

function Drain({
  left,
  color,
  radius,
}: {
  left: SharedValue<number>;
  color: string;
  radius: number;
}) {
  const bar = useAnimatedStyle(() => ({
    width: `${left.value * 100}%`,
    opacity: Math.min(1, left.value * 5),
  }));
  const fill = { backgroundColor: color, borderRadius: radius };
  return (
    <View style={StyleSheet.absoluteFill}>
      <View style={[StyleSheet.absoluteFill, styles.spent, fill]} />
      <Animated.View style={[box.grow, fill, { minWidth: radius * 2 }, bar]} />
    </View>
  );
}

export function Button({
  label,
  icon,
  slot,
  color = seatColors[0],
  height,
  width,
  disabled = false,
  busy = false,
  round = false,
  flex,
  left,
  onPress,
  accessibilityLabel,
  style,
}: {
  label?: string;
  icon?: string;
  slot?: number;
  color?: string;
  height: number;
  width?: number;
  disabled?: boolean;
  busy?: boolean;
  round?: boolean;
  flex?: number;
  left?: SharedValue<number>;
  onPress: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const pressed = useSharedValue(0);
  const drop = Math.max(4, height * 0.11);
  const face = useAnimatedStyle(() => ({ transform: [{ translateY: pressed.value * drop }] }));
  const radius = round ? height / 2 : height * 0.36;
  const off = disabled || busy;
  const rim = Math.max(3, Math.min(5, height * 0.085));
  const reach = Math.max(0, (44 - height) / 2 + rim);
  const glyph = height * (label ? 0.42 : 0.5);
  return (
    <View
      style={[{ height: height + drop, width: round ? height : width, flex }, style]}
      pointerEvents="box-none"
    >
      <View style={[styles.shade, { top: drop, height, borderRadius: radius }]} />
      <Animated.View style={[styles.face, { height, borderRadius: radius, padding: rim }, face]}>
        <Pressable
          style={[
            styles.press,
            {
              gap: height * 0.14,
              paddingHorizontal: round ? 0 : height * 0.3,
              borderRadius: radius - rim,
              backgroundColor: disabled ? colors.muted : left ? colors.paper : color,
            },
            slot !== undefined && { paddingHorizontal: 0, gap: 0, justifyContent: "flex-start" },
          ]}
          disabled={off}
          hitSlop={reach}
          onPressIn={() => pressed.set(withTiming(1, PRESS_IN))}
          onPressOut={() => pressed.set(withSpring(0, PRESS_OUT))}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            onPress();
          }}
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel ?? label}
          accessibilityState={{ disabled: off, busy }}
        >
          {left && <Drain left={left} color={color} radius={radius - rim} />}
          {icon && (
            <View style={{ width: slot, alignItems: "center" }}>
              <Image
                source={{ uri: icon }}
                style={{ width: glyph, height: glyph, opacity: off ? 0.55 : 1 }}
              />
            </View>
          )}
          {label && (
            <Txt
              size={height * 0.4}
              color={ink}
              caps
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.7}
              style={[styles.label, off && styles.dim]}
            >
              {label}
            </Txt>
          )}
        </Pressable>
      </Animated.View>
    </View>
  );
}

export function CornerButton({
  s,
  icon,
  label,
  onPress,
}: {
  s: number;
  icon: string;
  label: string;
  onPress: () => void;
}) {
  return (
    <Button
      round
      icon={icon}
      color={colors.white}
      height={buttonSize.small * s}
      onPress={onPress}
      accessibilityLabel={label}
    />
  );
}

const styles = StyleSheet.create({
  shade: { position: "absolute", left: 0, right: 0, backgroundColor: ink },
  face: { backgroundColor: ink },
  press: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center" },
  spent: { opacity: 0.35 },
  label: { flexShrink: 1 },
  dim: { opacity: 0.55 },
});
