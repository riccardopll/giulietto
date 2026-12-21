import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import Animated from "react-native-reanimated";
import { glyphs } from "../match/sprites";
import { t } from "../strings";
import { colors } from "../theme";
import { Button } from "./button";
import type { Metrics } from "./metrics";
import { dropIn } from "./motion";
import { Txt } from "./text";

export function Header({
  m,
  title,
  onBack,
  backIcon = glyphs.back,
  backLabel = t.back,
  children,
}: {
  m: Metrics;
  title: string;
  onBack: () => void;
  backIcon?: string;
  backLabel?: string;
  children?: ReactNode;
}) {
  const size = 48 * m.s;
  return (
    <Animated.View entering={dropIn()} style={[styles.row, { height: 58 * m.s, gap: 12 * m.s }]}>
      <Button
        round
        icon={backIcon}
        color={colors.white}
        height={size}
        onPress={onBack}
        accessibilityLabel={backLabel}
      />
      <Txt
        size={27 * m.s}
        caps
        numberOfLines={1}
        adjustsFontSizeToFit
        accessibilityRole="header"
        style={styles.title}
      >
        {title}
      </Txt>
      {children ?? <View style={{ width: size }} />}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center" },
  title: {
    flex: 1,
    textAlign: "center",
    textShadowColor: "#120833",
    textShadowOffset: { width: 0, height: 3 },
    textShadowRadius: 0.01,
  },
});
