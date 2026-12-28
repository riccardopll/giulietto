import {
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextProps,
  type TextStyle,
} from "react-native";
import { colors, font, ink, textSize } from "../theme";

export const RIM = Array.from({ length: 16 }, (_, index) => ({
  x: Math.cos((index * Math.PI) / 8),
  y: Math.sin((index * Math.PI) / 8),
}));

const LOWER = RIM.slice(0, 9);

export function Txt({
  size,
  color = colors.white,
  caps,
  center,
  style,
  ...props
}: TextProps & { size: number; color?: string; caps?: boolean; center?: boolean }) {
  return (
    <Text
      allowFontScaling={false}
      {...props}
      style={[
        styles.text,
        { fontSize: Math.max(textSize.tag, size), color },
        caps && styles.caps,
        center && styles.center,
        style,
      ]}
    />
  );
}

export function raise(depth: number) {
  return {
    paddingBottom: depth,
    marginBottom: -depth,
    textShadowColor: ink,
    textShadowOffset: { width: 0, height: depth },
    textShadowRadius: 0.01,
  };
}

export function Outlined({
  children,
  size,
  color,
  rim,
  drop = rim,
  style,
  fit,
}: {
  children: string;
  size: number;
  color: string;
  rim: number;
  drop?: number;
  style?: StyleProp<TextStyle>;
  fit?: boolean;
}) {
  const copy = (key: string | number, x: number, y: number, tint: string) => (
    <Text
      key={key}
      allowFontScaling={false}
      numberOfLines={1}
      adjustsFontSizeToFit={fit}
      style={[
        styles.text,
        styles.caps,
        styles.center,
        key === "face" ? null : styles.layer,
        { fontSize: size, color: tint, transform: [{ translateX: x }, { translateY: y }] },
        style,
      ]}
    >
      {children}
    </Text>
  );
  return (
    <View style={{ paddingHorizontal: rim, paddingTop: rim, paddingBottom: rim + drop }}>
      <View style={[styles.under, { left: rim, right: rim, top: rim }]}>
        {RIM.map((at, index) => copy(index, at.x * rim, at.y * rim, ink))}
        {drop > 0 &&
          LOWER.map((at, index) => copy(`drop${index}`, at.x * rim, at.y * rim + drop, ink))}
      </View>
      {copy("face", 0, 0, color)}
    </View>
  );
}

const styles = StyleSheet.create({
  text: { fontFamily: font },
  caps: { textTransform: "uppercase" },
  center: { textAlign: "center" },
  under: { position: "absolute", bottom: 0 },
  layer: { position: "absolute", left: 0, right: 0, top: 0 },
});
