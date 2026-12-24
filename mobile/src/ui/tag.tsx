import type { ReactNode } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { colors, ink, smooth, textSize } from "../theme";
import { Plate } from "./panel";
import { Txt } from "./text";

export function Tag({
  s,
  size = textSize.tag,
  color = colors.lilac,
  caps,
  style,
  children,
}: {
  s: number;
  size?: number;
  color?: string;
  caps?: boolean;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  return (
    <View style={[styles.rim, { borderRadius: 9 * s, padding: 3 * s }, style]}>
      <View
        style={{
          minWidth: size * 1.25 * s,
          borderRadius: 6 * s,
          paddingHorizontal: 5 * s,
          backgroundColor: color,
        }}
      >
        <Txt size={size * s} color={ink} caps={caps} center>
          {children}
        </Txt>
      </View>
    </View>
  );
}

export function NameTag({
  name,
  color,
  size,
  avatar,
  faded = false,
  moving = false,
  style,
}: {
  name: string;
  color: string;
  size: number;
  avatar: number;
  faded?: boolean;
  moving?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Plate
      color={faded ? colors.ash : color}
      radius={size * 0.75}
      rim={Math.max(2, size * 0.14)}
      style={[{ height: size * 1.8, marginTop: avatar * -0.06 }, style]}
      inner={[styles.name, { paddingHorizontal: size * 0.4 }, moving && smooth]}
    >
      <Txt
        size={size}
        color={faded ? colors.ash : colors.white}
        center
        numberOfLines={1}
        style={{ lineHeight: size * 1.16 }}
      >
        {name}
      </Txt>
    </Plate>
  );
}

const styles = StyleSheet.create({
  rim: { backgroundColor: ink },
  name: { flex: 1, justifyContent: "center" },
});
