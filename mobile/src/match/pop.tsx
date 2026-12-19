import { useEffect, type ReactNode } from "react";
import type { StyleProp, ViewStyle } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
} from "react-native-reanimated";

type Props = { delay?: number; from?: number; style?: StyleProp<ViewStyle>; children: ReactNode };

export function Pop({ delay = 0, from = 0.2, style, children }: Props) {
  const grow = useSharedValue(0);
  useEffect(() => {
    grow.value = withDelay(delay, withSpring(1, { mass: 0.6, stiffness: 260, damping: 13 }));
  }, [grow, delay]);
  const pop = useAnimatedStyle(() => ({
    opacity: Math.min(1, grow.value * 5),
    transform: [{ scale: from + (1 - from) * grow.value }],
  }));
  return <Animated.View style={[style, pop]}>{children}</Animated.View>;
}
