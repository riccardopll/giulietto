import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle } from "react-native-reanimated";
import { t } from "../strings";
import { colors, ink } from "../theme";
import { useBack } from "./back";
import { useKeyboard } from "./keyboard";
import type { Metrics } from "./metrics";
import { fadeIn, fadeOut, popIn, popOut } from "./motion";
import { Panel } from "./panel";
import { Txt } from "./text";

export function Sheet({
  m,
  title,
  message,
  children,
  onClose,
}: {
  m: Metrics;
  title: string;
  message?: string;
  children?: ReactNode;
  onClose: () => void;
}) {
  const keyboard = useKeyboard();
  useBack(onClose);
  const lift = useAnimatedStyle(() => ({ transform: [{ translateY: -keyboard.value / 2 }] }));
  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
      <Animated.View
        entering={fadeIn()}
        exiting={fadeOut}
        style={[StyleSheet.absoluteFill, styles.scrim]}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={t.close} />
      </Animated.View>
      <Animated.View style={[styles.centre, lift]} pointerEvents="box-none">
        <Animated.View entering={popIn()} exiting={popOut} style={{ width: m.column }}>
          <Panel
            color={colors.paper}
            radius={26 * m.s}
            drop={8 * m.s}
            rim={5}
            inner={{ padding: 20 * m.s, gap: 14 * m.s }}
          >
            <Txt size={25 * m.s} color={ink} caps center accessibilityRole="header">
              {title}
            </Txt>
            {message && (
              <Txt
                size={16.5 * m.s}
                color={ink}
                center
                style={{ lineHeight: 22 * m.s, opacity: 0.82 }}
              >
                {message}
              </Txt>
            )}
            {children}
          </Panel>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

export function SheetActions({ m, children }: { m: Metrics; children: ReactNode }) {
  return <View style={[styles.actions, { gap: 12 * m.s, marginTop: 4 * m.s }]}>{children}</View>;
}

const styles = StyleSheet.create({
  scrim: { backgroundColor: colors.scrim },
  centre: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center" },
  actions: { flexDirection: "row" },
});
