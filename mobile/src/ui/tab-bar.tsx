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
import { colors, fade, ink, seatColors } from "../theme";
import { Glass } from "./glass";
import type { Metrics } from "./metrics";
import { dropUp, PRESS_IN, PRESS_OUT } from "./motion";
import { Txt } from "./text";

export type Page = "leaderboard" | "home" | "profile" | "settings";

const TABS: { page: Page; text: keyof typeof t.tabs; icon: string }[] = [
  { page: "leaderboard", text: "leaderboard", icon: glyphs.trophy },
  { page: "home", text: "play", icon: glyphs.cards },
  { page: "profile", text: "profile", icon: glyphs.person },
];
export const PAGES: Page[] = [...TABS.map((tab) => tab.page), "settings"];
const HEIGHT = 64;
const INSET = 4;
const PLAY = 78;
const RIM = 4;
const DROP = 5;
export const RISE = PLAY + DROP - HEIGHT;
const GLOW = { duration: 140 };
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
          withTiming(0.88, { duration: 70 }),
          withSpring(1, { duration: 380, dampingRatio: 0.6 }),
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
      accessibilityLabel={t.tabs[tab.text]}
      accessibilityState={{ selected }}
    >
      <Animated.View style={jump}>
        <Image source={{ uri: tab.icon }} style={[styles.icon, { tintColor: color }]} />
      </Animated.View>
      <Txt size={12} color={color}>
        {t.tabs[tab.text]}
      </Txt>
    </Pressable>
  );
}

function Play({ selected, onPress }: { selected: boolean; onPress: () => void }) {
  const pressed = useSharedValue(0);
  const face = useAnimatedStyle(() => ({ transform: [{ translateY: pressed.value * DROP }] }));
  return (
    <View style={styles.tab}>
      <View style={styles.play}>
        <View style={[styles.disc, styles.shade]} />
        <Animated.View style={[styles.disc, face]}>
          <Pressable
            style={styles.face}
            onPressIn={() => pressed.set(withTiming(1, PRESS_IN))}
            onPressOut={() => pressed.set(withSpring(0, PRESS_OUT))}
            onPress={onPress}
            accessibilityRole="tab"
            accessibilityLabel={t.tabs.play}
            accessibilityState={{ selected }}
          >
            <Image source={{ uri: glyphs.cards }} style={styles.cards} />
            <Txt size={16} color={ink}>
              {t.tabs.play}
            </Txt>
          </Pressable>
        </Animated.View>
      </View>
    </View>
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
  const current = page === "settings" ? "profile" : page;
  const active = TABS.findIndex((tab) => tab.page === current);
  const shown = current === "home" ? 0 : 1;
  const left = useSharedValue(INSET + active * slot);
  const right = useSharedValue(INSET + (active + 1) * slot);
  const held = useSharedValue(0);
  const lit = useSharedValue(shown);

  useEffect(() => {
    lit.set(withTiming(shown, GLOW));
    const target = INSET + active * slot;
    const forward = target > left.get();
    left.set(withSpring(target, forward ? TRAIL : LEAD));
    right.set(withSpring(target + slot, forward ? LEAD : TRAIL));
  }, [active, left, lit, right, shown, slot]);

  const pan = useMemo(() => {
    const choose = (index: number) => {
      Haptics.selectionAsync();
      onChange(TABS[index].page);
    };
    return Gesture.Pan()
      .activeOffsetX([-8, 8])
      .onStart(() => {
        held.set(withSpring(1));
        lit.set(withTiming(1, GLOW));
      })
      .onUpdate((event) => {
        const x = Math.max(INSET, Math.min(width - INSET - slot, event.x - slot / 2));
        left.set(withSpring(x, LEAD));
        right.set(withSpring(x + slot, LEAD));
      })
      .onFinalize((event, success) => {
        held.set(withSpring(0));
        if (!success) {
          lit.set(withTiming(shown, GLOW));
          return;
        }
        const index = Math.max(0, Math.min(TABS.length - 1, Math.floor((event.x - INSET) / slot)));
        left.set(withSpring(INSET + index * slot, TRAIL));
        right.set(withSpring(INSET + (index + 1) * slot, TRAIL));
        lit.set(withTiming(TABS[index].page === "home" ? 0 : 1, GLOW));
        runOnJS(choose)(index);
      });
  }, [held, left, lit, onChange, right, shown, slot, width]);

  const pill = useAnimatedStyle(() => ({
    opacity: lit.value,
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
          {TABS.map((tab) => {
            const props = {
              selected: tab.page === current,
              onPress: () => {
                if (tab.page === page) return;
                Haptics.selectionAsync();
                onChange(tab.page);
              },
            };
            return tab.page === "home" ? (
              <Play key={tab.page} {...props} />
            ) : (
              <Tab key={tab.page} tab={tab} {...props} />
            );
          })}
        </View>
      </GestureDetector>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bar: { position: "absolute", height: HEIGHT },
  tabs: { flex: 1, flexDirection: "row", paddingHorizontal: INSET },
  tab: { flex: 1, alignItems: "center", justifyContent: "center", gap: 3 },
  play: { position: "absolute", bottom: 0, width: PLAY, height: PLAY + DROP },
  disc: { width: PLAY, height: PLAY, borderRadius: PLAY / 2, padding: RIM, backgroundColor: ink },
  shade: { position: "absolute", top: DROP },
  face: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: PLAY / 2 - RIM,
    backgroundColor: seatColors[0],
  },
  cards: { width: 33, height: 33 },
  icon: { width: 26, height: 26 },
  pill: {
    position: "absolute",
    top: INSET,
    bottom: INSET,
    borderRadius: HEIGHT / 2 - INSET,
    backgroundColor: fade(colors.white, 0.16),
  },
});
