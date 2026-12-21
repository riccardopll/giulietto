import { useEffect } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  FadeOutUp,
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { colors, ink, seatColors } from "../theme";
import { Button } from "./button";
import { useMetrics, type Metrics } from "./metrics";
import { dropIn } from "./motion";
import { Plate } from "./panel";
import { Txt } from "./text";
import { toast, useToasts, type Toast } from "./toast";

function Countdown({ until, total, height }: { until: number; total: number; height: number }) {
  const left = useSharedValue(1);
  useEffect(() => {
    const remaining = Math.max(0, until - Date.now());
    left.set(remaining / total);
    left.set(withTiming(0, { duration: remaining, easing: Easing.linear }));
  }, [until, total, left]);
  const bar = useAnimatedStyle(() => ({ width: `${left.value * 100}%` }));
  return (
    <View style={[styles.track, { height, borderRadius: height / 2 }]}>
      <Animated.View style={[styles.bar, { borderRadius: height / 2 }, bar]} />
    </View>
  );
}

function Card({ entry, m }: { entry: Toast; m: Metrics }) {
  const tone = entry.until ? seatColors[0] : colors.warn;
  return (
    <Animated.View
      entering={dropIn()}
      exiting={FadeOutUp.duration(160)}
      layout={LinearTransition.duration(180)}
      style={{ paddingBottom: 6 * m.s }}
    >
      <View style={[styles.shade, { top: 6 * m.s, borderRadius: 20 * m.s }]} />
      <Plate color={tone} radius={20 * m.s} rim={3.5} inner={{ padding: 12 * m.s, gap: 10 * m.s }}>
        <Pressable
          style={[styles.row, { gap: 10 * m.s }]}
          onPress={() => toast.dismiss(entry.id)}
          accessibilityRole="alert"
          accessibilityLabel={entry.message}
        >
          <Txt size={16 * m.s} style={[styles.message, { lineHeight: 21 * m.s }]}>
            {entry.message}
          </Txt>
          {entry.action && (
            <Button
              label={entry.action.label}
              height={40 * m.s}
              text={17 * m.s}
              onPress={() => {
                toast.dismiss(entry.id);
                entry.action!.onPress();
              }}
            />
          )}
        </Pressable>
        {entry.until && entry.total && (
          <Countdown until={entry.until} total={entry.total} height={7 * m.s} />
        )}
      </Plate>
    </Animated.View>
  );
}

export function Toaster() {
  const toasts = useToasts();
  const m = useMetrics();
  return (
    <View
      pointerEvents="box-none"
      style={[styles.stack, { top: m.top + 4 * m.s, left: m.left, width: m.column, gap: 4 * m.s }]}
    >
      {toasts.map((entry) => (
        <Card key={entry.id} entry={entry} m={m} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { position: "absolute" },
  shade: { position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: ink },
  row: { flexDirection: "row", alignItems: "center" },
  message: { flex: 1 },
  track: { backgroundColor: colors.socket, overflow: "hidden" },
  bar: { height: "100%", backgroundColor: seatColors[0] },
});
