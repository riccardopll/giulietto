import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle } from "react-native-reanimated";
import { t } from "../strings";
import { buttonSize, colors, fade, ink, surface, textSize } from "../theme";
import { useBack } from "./back";
import { Button } from "./button";
import { useKeyboard } from "./keyboard";
import type { Metrics } from "./metrics";
import { fadeIn, fadeOut, popIn, popOut } from "./motion";
import { Panel } from "./panel";
import { Txt } from "./text";

export function Sheet({
  m,
  title,
  message,
  crest,
  children,
  onClose,
}: {
  m: Metrics;
  title: string;
  message?: string;
  crest?: ReactNode;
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
        <Animated.View entering={popIn()} exiting={popOut()} style={{ width: m.column }}>
          <Panel
            {...surface("sheet", m.s)}
            inner={{ padding: 20 * m.s, paddingTop: (crest ? 50 : 20) * m.s, gap: 14 * m.s }}
          >
            <Txt size={textSize.heading * m.s} caps center accessibilityRole="header">
              {title}
            </Txt>
            {message && (
              <Txt size={textSize.body * m.s} color={colors.lilac} center>
                {message}
              </Txt>
            )}
            {children}
          </Panel>
          {crest && (
            <View style={[styles.crest, { top: -40 * m.s }]} pointerEvents="none">
              {crest}
            </View>
          )}
        </Animated.View>
      </Animated.View>
    </View>
  );
}

export function SheetActions({
  m,
  cancel,
  confirm,
  color,
  busy,
  disabled,
  onCancel,
  onConfirm,
}: {
  m: Metrics;
  cancel: string;
  confirm: string;
  color?: string;
  busy?: boolean;
  disabled?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const height = buttonSize.medium * m.s;
  return (
    <View style={[styles.actions, { gap: 12 * m.s, marginTop: 4 * m.s }]}>
      <Button
        flex={1}
        label={cancel}
        color={colors.lilac}
        height={height}
        disabled={busy}
        onPress={onCancel}
      />
      <Button
        flex={1.25}
        label={confirm}
        color={color}
        height={height}
        busy={busy}
        disabled={disabled}
        onPress={onConfirm}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: { backgroundColor: fade(ink, 0.78) },
  centre: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center" },
  crest: { position: "absolute", left: 0, right: 0, alignItems: "center" },
  actions: { flexDirection: "row" },
});
