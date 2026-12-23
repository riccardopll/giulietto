import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { textSize } from "../theme";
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
  return (
    <View>
      <Txt size={textSize.title * m.s} center accessibilityRole="header" style={raise(3)}>
        {title}
      </Txt>
      <View style={[styles.corner, styles.left]}>{left}</View>
      <View style={[styles.corner, styles.right]}>{right}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  corner: { position: "absolute", top: 0, bottom: 0, justifyContent: "center" },
  left: { left: 0 },
  right: { right: 0 },
});
