import * as Haptics from "expo-haptics";
import type { ReactNode } from "react";
import { Pressable, type StyleProp, type ViewStyle } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { PRESS_IN, PRESS_OUT } from "./motion";

const REACH = 3;

export function Tap({
  children,
  label,
  onPress,
  disabled = false,
  selected,
  style,
  inner,
}: {
  children: ReactNode;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  selected?: boolean;
  style?: StyleProp<ViewStyle>;
  inner?: StyleProp<ViewStyle>;
}) {
  const pressed = useSharedValue(0);
  const squash = useAnimatedStyle(() => ({ transform: [{ scale: 1 - 0.06 * pressed.value }] }));
  return (
    <Animated.View style={[style, squash]}>
      <Pressable
        style={inner}
        hitSlop={REACH}
        disabled={disabled}
        onPressIn={() => pressed.set(withTiming(1, PRESS_IN))}
        onPressOut={() => pressed.set(withSpring(0, PRESS_OUT))}
        onPress={() => {
          Haptics.selectionAsync();
          onPress();
        }}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled, selected }}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}
