import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { buttonSize, textSize } from "../theme";
import type { Metrics } from "./metrics";
import { raise, Txt } from "./text";

export function Header({
  m,
  title,
  left,
  right,
}: {
  m: Metrics;
  title: string;
  left?: ReactNode;
  right?: ReactNode;
}) {
  const inset = left || right ? (buttonSize.small + 10) * m.s : 0;
  return (
    <View style={[styles.bar, { minHeight: buttonSize.small * m.s }]}>
      <Txt
        size={textSize.title * m.s}
        center
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.7}
        accessibilityRole="header"
        style={[raise(3), { marginHorizontal: inset }]}
      >
        {title}
      </Txt>
      <View style={[styles.corner, styles.left]}>{left}</View>
      <View style={[styles.corner, styles.right]}>{right}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { justifyContent: "center" },
  corner: { position: "absolute", top: 0, bottom: 0, justifyContent: "center" },
  left: { left: 0 },
  right: { right: 0 },
});
