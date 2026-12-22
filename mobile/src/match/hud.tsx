import { memo, useEffect, useRef } from "react";
import { Image, StyleSheet, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { t } from "../strings";
import { colors } from "../theme";
import { Button, Spinner } from "../ui/button";
import { popIn, popOut } from "../ui/motion";
import { Plate } from "../ui/panel";
import { Outlined, Txt } from "../ui/text";
import type { Geometry } from "./layout";
import { glyphs, sprites } from "./sprites";

function Tally({ g, predicted, count }: { g: Geometry; predicted: number; count: number }) {
  const u = g.u;
  const delta = predicted - count;
  const pop = useSharedValue(0);
  const was = useRef(delta);

  useEffect(() => {
    if (was.current === delta) return;
    was.current = delta;
    pop.set(
      withSequence(
        withTiming(1, { duration: 110 }),
        withSpring(0, { duration: 460, dampingRatio: 0.38 }),
      ),
    );
  }, [delta, pop]);

  const grow = useAnimatedStyle(() => ({ transform: [{ scale: 1 + 0.25 * pop.value }] }));
  return (
    <Animated.View
      entering={popIn()}
      exiting={popOut}
      pointerEvents="none"
      accessible
      accessibilityLabel={t.table.tally(predicted, delta, count)}
      style={[styles.abs, styles.row, { right: 20 * u, top: g.hintY - 22 * u, height: 44 * u }]}
    >
      <Animated.View style={grow}>
        <Outlined size={27 * u} color={colors.white} rim={2.8 * u}>
          {delta > 0 ? `+${delta}` : delta < 0 ? `−${-delta}` : "0"}
        </Outlined>
      </Animated.View>
    </Animated.View>
  );
}

export const Hud = memo(function Hud({
  g,
  predicted,
  count,
  spectators,
  connection,
  onLeave,
}: {
  g: Geometry;
  predicted: number | null;
  count: number;
  spectators: number;
  connection: string;
  onLeave: () => void;
}) {
  const u = g.u;
  return (
    <>
      <View style={[styles.abs, { left: 14 * u, top: g.top + 4 * u }]}>
        <Button
          round
          icon={glyphs.exit}
          color={colors.white}
          height={44 * u}
          onPress={onLeave}
          accessibilityLabel={t.table.leave}
        />
      </View>
      <View
        pointerEvents="none"
        style={[styles.abs, styles.side, { right: 14 * u, top: g.top + 8 * u, gap: 5 * u }]}
      >
        {spectators > 0 && (
          <Animated.View
            entering={popIn()}
            exiting={popOut}
            accessible
            accessibilityLabel={t.spectators(spectators)}
          >
            <View style={styles.row}>
              <Image source={{ uri: sprites.eye }} style={{ width: 32 * u, height: 32 * u }} />
              <Outlined size={19 * u} color={colors.white} rim={2.6 * u} drop={2 * u}>
                {`${spectators}`}
              </Outlined>
            </View>
          </Animated.View>
        )}
        {connection !== "" && (
          <Animated.View entering={popIn()} exiting={popOut}>
            <Plate
              color={colors.warn}
              radius={12 * u}
              inner={[
                styles.row,
                { paddingHorizontal: 8 * u, paddingVertical: 2.5 * u, gap: 5 * u },
              ]}
            >
              <Spinner size={15 * u} />
              <Txt size={13 * u} caps>
                {connection === "connecting" ? t.table.connecting : t.table.reconnecting}
              </Txt>
            </Plate>
          </Animated.View>
        )}
      </View>
      {predicted !== null && <Tally g={g} predicted={predicted} count={count} />}
    </>
  );
});

const styles = StyleSheet.create({
  abs: { position: "absolute" },
  side: { alignItems: "flex-end" },
  row: { flexDirection: "row", alignItems: "center" },
});
