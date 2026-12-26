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
import { box } from "../ui/box";
import { CornerButton } from "../ui/button";
import { popIn, popOut } from "./pop";
import { Outlined } from "../ui/text";
import type { Geometry } from "./layout";
import { Signal } from "./signal";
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
      exiting={popOut()}
      pointerEvents="none"
      accessible
      accessibilityLabel={t.table.tally(predicted, delta, count)}
      style={[box.abs, box.row, { right: 20 * u, top: g.rail.y - 22 * u, height: 44 * u }]}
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
      <View style={[box.abs, { left: 14 * u, top: g.top + 4 * u }]}>
        <CornerButton s={u} icon={glyphs.exit} label={t.table.leave} onPress={onLeave} />
      </View>
      <View
        pointerEvents="none"
        style={[box.abs, styles.side, { right: 14 * u, top: g.top + 8 * u, gap: 5 * u }]}
      >
        {spectators > 0 && (
          <Animated.View
            entering={popIn()}
            exiting={popOut()}
            accessible
            accessibilityLabel={t.spectators(spectators)}
          >
            <View style={box.row}>
              <Image source={{ uri: sprites.eye }} style={{ width: 32 * u, height: 32 * u }} />
              <Outlined size={19 * u} color={colors.white} rim={2.6 * u} drop={2 * u}>
                {`${spectators}`}
              </Outlined>
            </View>
          </Animated.View>
        )}
      </View>
      {predicted !== null && <Tally g={g} predicted={predicted} count={count} />}
      {connection !== "" && (
        <Signal
          g={g}
          label={connection === "connecting" ? t.table.connecting : t.table.reconnecting}
        />
      )}
    </>
  );
});

const styles = StyleSheet.create({
  side: { alignItems: "flex-end" },
});
