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
  onPress,
  disabled = false,
  instant = false,
  inner,
}: {
  children: ReactNode;
  onPress: () => void;
  disabled?: boolean;
  instant?: boolean;
  inner?: StyleProp<ViewStyle>;
}) {
  const pressed = useSharedValue(0);
  const squash = useAnimatedStyle(() => ({ transform: [{ scale: 1 - 0.06 * pressed.value }] }));
  const press = () => {
    Haptics.selectionAsync();
    onPress();
  };
  return (
    <Animated.View style={squash}>
      <Pressable
        style={inner}
        hitSlop={REACH}
        disabled={disabled}
        onPressIn={() => {
          pressed.set(withTiming(1, PRESS_IN));
          if (instant) press();
        }}
        onPressOut={() => pressed.set(withSpring(0, PRESS_OUT))}
        onPress={instant ? undefined : press}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}
