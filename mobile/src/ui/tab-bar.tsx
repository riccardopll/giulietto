import * as Haptics from "expo-haptics";
import { useEffect, useMemo } from "react";
import { Image, Pressable, StyleSheet, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { glyphs } from "../match/sprites";
import { t } from "../strings";
import { colors, seatColors } from "../theme";
import { Glass } from "./glass";
import type { Metrics } from "./metrics";
import { dropUp } from "./motion";
import { Txt } from "./text";

export type Page = "leaderboard" | "home" | "profile";

const TABS: { page: Page; label: string; icon: string }[] = [
  { page: "leaderboard", label: t.tabs.leaderboard, icon: glyphs.trophy },
  { page: "home", label: t.tabs.play, icon: glyphs.cards },
  { page: "profile", label: t.tabs.profile, icon: glyphs.person },
];
export const PAGES = TABS.map((tab) => tab.page);
const HEIGHT = 64;
const INSET = 4;
const LEAD = { mass: 1, stiffness: 520, damping: 34 };
const TRAIL = { mass: 1, stiffness: 210, damping: 24 };

function Tab({
  tab,
  selected,
  onPress,
}: {
  tab: (typeof TABS)[number];
  selected: boolean;
  onPress: () => void;
}) {
  const hop = useSharedValue(1);
  useEffect(() => {
    if (selected)
      hop.set(
        withSequence(
          withTiming(0.82, { duration: 70 }),
          withSpring(1, { duration: 420, dampingRatio: 0.42 }),
        ),
      );
  }, [hop, selected]);
  const jump = useAnimatedStyle(() => ({ transform: [{ scale: hop.value }] }));
  const color = selected ? seatColors[0] : colors.white;
  return (
    <Pressable
      style={styles.tab}
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityLabel={tab.label}
      accessibilityState={{ selected }}
    >
      <Animated.View style={jump}>
        <Image source={{ uri: tab.icon }} style={[styles.icon, { tintColor: color }]} />
      </Animated.View>
      <Txt size={12} color={color}>
        {tab.label}
      </Txt>
    </Pressable>
  );
}

export function barSpace(m: Metrics) {
  return barBottom(m) + HEIGHT;
}

function barBottom(m: Metrics) {
  return Math.max(12, m.bottom - 13);
}

export function TabBar({
  m,
  page,
  onChange,
}: {
  m: Metrics;
  page: Page;
  onChange: (page: Page) => void;
}) {
  const width = m.column;
  const slot = (width - INSET * 2) / TABS.length;
  const active = TABS.findIndex((tab) => tab.page === page);
  const left = useSharedValue(INSET + active * slot);
  const right = useSharedValue(INSET + (active + 1) * slot);
  const held = useSharedValue(0);

  useEffect(() => {
    const target = INSET + active * slot;
    const forward = target > left.get();
    left.set(withSpring(target, forward ? TRAIL : LEAD));
    right.set(withSpring(target + slot, forward ? LEAD : TRAIL));
  }, [active, left, right, slot]);

  const pan = useMemo(() => {
    const choose = (index: number) => {
      Haptics.selectionAsync();
      onChange(TABS[index].page);
    };
    return Gesture.Pan()
      .activeOffsetX([-8, 8])
      .onStart(() => held.set(withSpring(1)))
      .onUpdate((event) => {
        const x = Math.max(INSET, Math.min(width - INSET - slot, event.x - slot / 2));
        left.set(withSpring(x, LEAD));
        right.set(withSpring(x + slot, LEAD));
      })
      .onFinalize((event, success) => {
        held.set(withSpring(0));
        if (!success) return;
        const index = Math.max(0, Math.min(TABS.length - 1, Math.floor((event.x - INSET) / slot)));
        left.set(withSpring(INSET + index * slot, TRAIL));
        right.set(withSpring(INSET + (index + 1) * slot, TRAIL));
        runOnJS(choose)(index);
      });
  }, [held, left, onChange, right, slot, width]);

  const pill = useAnimatedStyle(() => ({
    left: left.value,
    width: right.value - left.value,
    transform: [{ scale: 1 + 0.08 * held.value }],
  }));

  return (
    <Animated.View
      entering={dropUp()}
      style={[styles.bar, { width, left: m.left, bottom: barBottom(m) }]}
      accessibilityRole="tablist"
    >
      <Glass radius={HEIGHT / 2} style={StyleSheet.absoluteFill} />
      <GestureDetector gesture={pan}>
        <View style={styles.tabs}>
          <Animated.View style={[styles.pill, pill]} />
          {TABS.map((tab) => (
            <Tab
              key={tab.page}
              tab={tab}
              selected={tab.page === page}
              onPress={() => {
                if (tab.page === page) return;
                Haptics.selectionAsync();
                onChange(tab.page);
              }}
            />
          ))}
        </View>
      </GestureDetector>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bar: { position: "absolute", height: HEIGHT },
  tabs: { flex: 1, flexDirection: "row", paddingHorizontal: INSET },
  tab: { flex: 1, alignItems: "center", justifyContent: "center", gap: 3 },
  icon: { width: 26, height: 26 },
  pill: {
    position: "absolute",
    top: INSET,
    bottom: INSET,
    borderRadius: HEIGHT / 2 - INSET,
    backgroundColor: "rgba(255,255,255,0.16)",
  },
});
