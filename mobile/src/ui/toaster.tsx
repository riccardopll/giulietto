import { Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeOutUp, LinearTransition } from "react-native-reanimated";
import { colors, ink } from "../theme";
import { useMetrics, type Metrics } from "./metrics";
import { dropIn } from "./motion";
import { Plate } from "./panel";
import { Txt } from "./text";
import { toast, useToasts, type Toast } from "./toast";

function Card({ entry, m }: { entry: Toast; m: Metrics }) {
  return (
    <Animated.View
      entering={dropIn()}
      exiting={FadeOutUp.duration(160)}
      layout={LinearTransition.duration(180)}
      style={{ paddingBottom: 6 * m.s }}
    >
      <View style={[styles.shade, { top: 6 * m.s, borderRadius: 20 * m.s }]} />
      <Plate color={colors.warn} radius={20 * m.s} rim={3.5} inner={{ padding: 12 * m.s }}>
        <Pressable
          onPress={() => toast.dismiss(entry.id)}
          accessibilityRole="alert"
          accessibilityLabel={entry.message}
        >
          <Txt size={16 * m.s} style={{ lineHeight: 21 * m.s }}>
            {entry.message}
          </Txt>
        </Pressable>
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
});
