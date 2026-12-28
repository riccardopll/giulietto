import * as Haptics from "expo-haptics";
import { useEffect } from "react";
import { Image, Pressable, StyleSheet, View } from "react-native";
import Animated, {
  interpolate,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withSpring,
  type SharedValue,
} from "react-native-reanimated";
import { sprites } from "../match/sprites";
import { t } from "../strings";
import { colors, ink } from "../theme";
import { box } from "./box";
import type { Metrics } from "./metrics";
import { dropUp } from "./motion";
import { Outlined } from "./text";

export type Page = "leaderboard" | "home" | "profile" | "settings";

const TABS: { page: Page; text: keyof typeof t.tabs; icon: string }[] = [
  { page: "leaderboard", text: "leaderboard", icon: sprites.cup },
  { page: "home", text: "play", icon: sprites.deck },
  { page: "profile", text: "profile", icon: sprites.player },
];
export const PAGES: Page[] = [...TABS.map((tab) => tab.page), "settings"];
export const RISE = 20;
const HEIGHT = 58;
const RIM = 4;
const WIDER = 0.4;
const ICON = 66;
const SMALL = 0.68;
const BELOW = 60;
const MOVE = { duration: 420, dampingRatio: 0.78 };

function Tab({
  m,
  tab,
  index,
  at,
  slot,
  onPress,
}: {
  m: Metrics;
  tab: (typeof TABS)[number];
  index: number;
  at: SharedValue<number>;
  slot: number;
  onPress: () => void;
}) {
  const near = useDerivedValue(() => Math.max(0, 1 - Math.abs(at.value - index)));
  const size = ICON * m.s;
  const place = useAnimatedStyle(() => ({ width: slot * (1 + WIDER * near.value) }));
  const pop = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(near.value, [0, 1], [HEIGHT / 2 + 2, 8]) * m.s - size / 2 },
      { scale: interpolate(near.value, [0, 1], [SMALL, 1]) },
    ],
  }));
  const show = useAnimatedStyle(() => ({
    opacity: interpolate(near.value, [0.5, 1], [0, 1], "clamp"),
    transform: [{ translateY: (1 - near.value) * 10 * m.s }],
  }));
  return (
    <Animated.View style={place}>
      <Pressable style={box.grow} onPress={onPress}>
        <Animated.View style={[styles.icon, pop]}>
          <Image source={{ uri: tab.icon }} style={{ width: size, height: size }} />
        </Animated.View>
        <Animated.View style={[styles.label, { top: 38 * m.s }, show]}>
          <Outlined
            size={18 * m.s}
            color={colors.white}
            rim={2.4 * m.s}
            drop={1.6 * m.s}
            style={styles.text}
          >
            {t.tabs[tab.text]}
          </Outlined>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

export function barSpace(m: Metrics) {
  return RIM + (HEIGHT - 8) * m.s + m.bottom;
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
  const slot = m.width / (TABS.length + WIDER);
  const current = page === "settings" ? "profile" : page;
  const active = TABS.findIndex((tab) => tab.page === current);
  const at = useSharedValue(active);

  useEffect(() => {
    at.set(withSpring(active, MOVE));
  }, [active, at]);

  const slab = useAnimatedStyle(() => ({ transform: [{ translateX: at.value * slot - RIM }] }));

  return (
    <Animated.View entering={dropUp()} style={[styles.bar, { height: barSpace(m) + BELOW }]}>
      <View style={styles.fill} />
      <Animated.View style={[styles.slab, { width: slot * (1 + WIDER) + RIM * 2 }, slab]}>
        <View style={styles.face} />
      </Animated.View>
      <View style={[box.grow, styles.tabs]}>
        {TABS.map((tab, index) => (
          <Tab
            key={tab.page}
            m={m}
            tab={tab}
            index={index}
            at={at}
            slot={slot}
            onPress={() => {
              if (tab.page === page) return;
              Haptics.selectionAsync();
              onChange(tab.page);
            }}
          />
        ))}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: -BELOW,
    paddingTop: RIM,
    backgroundColor: ink,
  },
  fill: {
    position: "absolute",
    left: 0,
    right: 0,
    top: RIM,
    bottom: 0,
    backgroundColor: colors.violet,
  },
  slab: {
    position: "absolute",
    top: RIM,
    bottom: 0,
    paddingHorizontal: RIM,
    backgroundColor: ink,
  },
  face: { flex: 1, backgroundColor: colors.tile },
  tabs: { flexDirection: "row" },
  icon: { position: "absolute", left: 0, right: 0, top: 0, alignItems: "center" },
  label: { position: "absolute", left: 0, right: 0 },
  text: { textTransform: "none" },
});
