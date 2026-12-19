import { useEffect } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import type { GameView } from "../../../src/shared/game";
import { avatarImages, cardBack } from "../assets";
import { colors } from "../theme";
import { FAN_DROP } from "./layout";

const BOUNCE = { duration: 320, dampingRatio: 0.55 };
const BOX = 96;

type Props = {
  player: GameView["players"][number];
  x: number;
  y: number;
  self: boolean;
  turn: boolean;
  won: boolean;
  collecting: boolean;
  taken: number;
};

export function Seat({ player, x, y, self, turn, won, collecting, taken }: Props) {
  const size = self ? 40 : 56;
  const grow = useSharedValue(1);
  const pulse = useSharedValue(0);
  const gold = useSharedValue(0);
  const pop = useSharedValue(1);

  useEffect(() => {
    grow.set(
      collecting
        ? withDelay(240, withSequence(withTiming(1.24, { duration: 110 }), withSpring(1, BOUNCE)))
        : withSpring(turn ? 1.14 : 1, BOUNCE),
    );
    pulse.set(
      turn
        ? withRepeat(
            withSequence(withTiming(1, { duration: 650 }), withTiming(0.35, { duration: 650 })),
            -1,
          )
        : withTiming(0, { duration: 200 }),
    );
    gold.set(withTiming(won ? 1 : 0, { duration: 200 }));
  }, [grow, pulse, gold, turn, won, collecting]);

  useEffect(() => {
    pop.set(withSequence(withTiming(1.4, { duration: 90 }), withSpring(1, BOUNCE)));
  }, [pop, taken]);

  const avatar = useAnimatedStyle(() => ({ transform: [{ scale: grow.value }] }));
  const turnRing = useAnimatedStyle(() => ({ opacity: pulse.value }));
  const goldRing = useAnimatedStyle(() => ({ opacity: gold.value }));
  const chip = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  const mid = (player.hand.length - 1) / 2;

  return (
    <View
      style={[
        styles.seat,
        self
          ? { left: x - 110, top: y - size / 2 - 3, width: 220, flexDirection: "row" }
          : { left: x - BOX / 2, top: y - size / 2 - 3, width: BOX },
      ]}
    >
      <Animated.View style={[{ width: size + 6, height: size + 6 }, avatar]}>
        <View style={styles.ring} />
        <Animated.View style={[styles.ring, styles.turnRing, turnRing]} />
        <Animated.View style={[styles.ring, styles.goldRing, goldRing]} />
        <Image source={avatarImages[player.avatar]} style={styles.avatar} />
      </Animated.View>
      <Text style={[styles.name, self && styles.selfName]} numberOfLines={1}>
        {player.name}
      </Text>
      <Animated.View style={[styles.chip, self ? styles.selfChip : styles.badge, chip]}>
        <Text style={styles.chipText}>
          {taken}/{player.bid ?? "–"}
        </Text>
      </Animated.View>
      {!self && (
        <View style={[styles.fan, { top: size / 2 + 3 + FAN_DROP - 14 }]}>
          {player.hand.map((_, index) => (
            <Image
              key={index}
              source={cardBack}
              style={[
                styles.mini,
                {
                  left: BOX / 2 - 8 + (index - mid) * 8,
                  top: 2 + (index - mid) * (index - mid) * 0.7,
                  transform: [{ rotate: `${(index - mid) * 8}deg` }],
                },
              ]}
            />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  seat: { position: "absolute", alignItems: "center", justifyContent: "center" },
  ring: {
    position: "absolute",
    left: 0,
    top: 0,
    right: 0,
    bottom: 0,
    borderRadius: 999,
    backgroundColor: colors.accent,
  },
  avatar: {
    position: "absolute",
    left: 3,
    top: 3,
    right: 3,
    bottom: 3,
    width: undefined,
    height: undefined,
    borderRadius: 999,
  },
  turnRing: {
    backgroundColor: colors.card,
    shadowColor: colors.card,
    shadowOpacity: 1,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 0 },
  },
  goldRing: {
    backgroundColor: colors.gold,
    shadowColor: colors.gold,
    shadowOpacity: 1,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 0 },
  },
  name: {
    maxWidth: BOX,
    marginTop: 3,
    fontSize: 13,
    fontWeight: "700",
    color: colors.card,
    textShadowColor: colors.secondaryForeground,
    textShadowRadius: 3,
    textShadowOffset: { width: 0, height: 1 },
  },
  selfName: { marginTop: 0, marginLeft: 8, fontSize: 15 },
  badge: { position: "absolute", top: -2, left: BOX / 2 + 12 },
  selfChip: { marginLeft: 8 },
  chip: {
    minWidth: 30,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
    alignItems: "center",
    backgroundColor: colors.foreground,
  },
  chipText: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.card,
    fontVariant: ["tabular-nums"],
  },
  fan: { position: "absolute", left: 0, width: BOX, height: 30 },
  mini: {
    position: "absolute",
    width: 16,
    height: 25.6,
    borderRadius: 2.5,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.foreground,
  },
});
