import { GlassView, isGlassEffectAPIAvailable } from "expo-glass-effect";
import type { ReactNode } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import { colors, fade, ink } from "../theme";

const real = isGlassEffectAPIAvailable();

export function Glass({
  radius,
  style,
  children,
}: {
  radius: number;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}) {
  if (!real)
    return (
      <View style={[{ borderRadius: radius, backgroundColor: ink, opacity: 0.94 }, style]}>
        {children}
      </View>
    );
  return (
    <GlassView
      glassEffectStyle="regular"
      colorScheme="dark"
      tintColor={fade(colors.dusk, 0.35)}
      isInteractive
      style={[{ borderRadius: radius }, style]}
    >
      {children}
    </GlassView>
  );
}
