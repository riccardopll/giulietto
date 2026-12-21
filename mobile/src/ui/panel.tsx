import type { ReactNode } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { colors, ink, smooth } from "../theme";

function turn(tilt?: number) {
  return tilt ? { transform: [{ rotate: `${tilt}deg` }] } : undefined;
}

export function Panel({
  children,
  color = colors.violet,
  radius,
  drop,
  rim = 4,
  tilt,
  style,
  inner,
}: {
  children?: ReactNode;
  color?: string;
  radius: number;
  drop: number;
  rim?: number;
  tilt?: number;
  style?: StyleProp<ViewStyle>;
  inner?: StyleProp<ViewStyle>;
}) {
  const fill = tilt ? smooth : undefined;
  return (
    <View style={[{ paddingBottom: drop }, turn(tilt), style]}>
      <View style={[styles.shade, { top: drop, borderRadius: radius }, fill]} />
      <View style={[styles.rim, { borderRadius: radius, padding: rim }, fill]}>
        <View
          style={[styles.face, { borderRadius: radius - rim, backgroundColor: color }, fill, inner]}
        >
          {children}
        </View>
      </View>
    </View>
  );
}

export function Plate({
  children,
  color,
  radius,
  rim = 2.5,
  tilt,
  style,
  inner,
}: {
  children?: ReactNode;
  color: string;
  radius: number;
  rim?: number;
  tilt?: number;
  style?: StyleProp<ViewStyle>;
  inner?: StyleProp<ViewStyle>;
}) {
  return (
    <View
      style={[{ padding: rim, borderRadius: radius, backgroundColor: color }, turn(tilt), style]}
    >
      <View
        style={[styles.plate, { borderRadius: radius - rim }, tilt ? smooth : undefined, inner]}
      >
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shade: { position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: ink },
  rim: { flexGrow: 1, backgroundColor: ink },
  face: { flexGrow: 1 },
  plate: { backgroundColor: ink },
});
