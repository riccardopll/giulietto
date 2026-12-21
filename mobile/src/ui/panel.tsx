import type { ReactNode } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { colors, ink } from "../theme";

export function Panel({
  children,
  color = colors.violet,
  radius,
  drop,
  rim = 4,
  style,
  inner,
}: {
  children?: ReactNode;
  color?: string;
  radius: number;
  drop: number;
  rim?: number;
  style?: StyleProp<ViewStyle>;
  inner?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[{ paddingBottom: drop }, style]}>
      <View style={[styles.shade, { top: drop, borderRadius: radius }]} />
      <View
        style={[
          styles.face,
          { borderRadius: radius, borderWidth: rim, backgroundColor: color },
          inner,
        ]}
      >
        {children}
      </View>
    </View>
  );
}

export function Plate({
  children,
  color,
  radius,
  rim = 2.5,
  style,
  inner,
}: {
  children?: ReactNode;
  color: string;
  radius: number;
  rim?: number;
  style?: StyleProp<ViewStyle>;
  inner?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[{ padding: rim, borderRadius: radius, backgroundColor: color }, style]}>
      <View style={[styles.plate, { borderRadius: radius - rim }, inner]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  shade: { position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: ink },
  face: { flexGrow: 1, borderColor: ink },
  plate: { backgroundColor: ink },
});
