import { GlassView, isGlassEffectAPIAvailable } from "expo-glass-effect";
import type { ReactNode } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import { ink } from "../theme";

const real = isGlassEffectAPIAvailable();

export function Glass({
  radius,
  tint = "rgba(42,19,120,0.35)",
  style,
  children,
}: {
  radius: number;
  tint?: string;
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
      tintColor={tint}
      isInteractive
      style={[{ borderRadius: radius }, style]}
    >
      {children}
    </GlassView>
  );
}
