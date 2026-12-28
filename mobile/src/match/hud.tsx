import { memo, useEffect, useRef, type ComponentProps } from "react";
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
import { Outlined, Txt } from "../ui/text";
import type { Geometry } from "./layout";
import { Signal } from "./signal";
import { glyphs, sprites } from "./sprites";

function Tally({
  g,
  predicted,
  count,
  talks,
}: {
  g: Geometry;
  predicted: number;
  count: number;
  talks: boolean;
}) {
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
      style={[
        box.abs,
        box.row,
        { right: (talks ? 64 : 20) * u, top: g.rail.y - 22 * u, height: 44 * u },
      ]}
    >
      <Animated.View style={grow}>
        <Outlined size={27 * u} color={colors.white} rim={2.8 * u}>
          {delta > 0 ? `+${delta}` : delta < 0 ? `−${-delta}` : "0"}
        </Outlined>
      </Animated.View>
    </Animated.View>
  );
}

export function Spectating({ g, table }: { g: Geometry; table: string }) {
  const { u } = g;
  return (
    <Animated.View
      entering={popIn(500)}
      exiting={popOut()}
      pointerEvents="none"
      style={[
        box.abs,
        styles.spectating,
        { left: g.cx - 104 * u, width: 208 * u, top: g.top + 2 * u, height: 46 * u },
      ]}
    >
      <Outlined size={21 * u} color={colors.white} rim={2.6 * u} style={styles.plain}>
        {t.table.spectating}
      </Outlined>
      {table !== "" && (
        <Txt size={15 * u} color={colors.lilac} numberOfLines={1} adjustsFontSizeToFit>
          {table}
        </Txt>
      )}
    </Animated.View>
  );
}

export const Hud = memo(function Hud({
  g,
  slide,
  predicted,
  count,
  spectators,
  connection,
  talks,
  onLeave,
}: {
  g: Geometry;
  slide: ComponentProps<typeof Animated.View>["style"];
  predicted: number | null;
  count: number;
  spectators: number;
  connection: string;
  talks: boolean;
  onLeave: () => void;
}) {
  const u = g.u;
  return (
    <>
      <View style={[box.abs, { left: 14 * u, top: g.top + 4 * u }]}>
        <CornerButton s={u} icon={glyphs.exit} onPress={onLeave} />
      </View>
      <View
        pointerEvents="none"
        style={[box.abs, styles.side, { right: 38 * u, top: g.top + 8 * u, gap: 5 * u }]}
      >
        {spectators > 0 && (
          <Animated.View entering={popIn()} exiting={popOut()}>
            <View style={box.row}>
              <Image source={{ uri: sprites.eye }} style={{ width: 32 * u, height: 32 * u }} />
              <Outlined size={19 * u} color={colors.white} rim={2.6 * u} drop={2 * u}>
                {`${spectators}`}
              </Outlined>
            </View>
          </Animated.View>
        )}
      </View>
      <Animated.View style={[styles.fill, slide]} pointerEvents="none">
        {predicted !== null && <Tally g={g} predicted={predicted} count={count} talks={talks} />}
        {connection !== "" && <Signal g={g} />}
      </Animated.View>
    </>
  );
});

const styles = StyleSheet.create({
  fill: { position: "absolute", left: 0, top: 0, right: 0, bottom: 0 },
  spectating: { alignItems: "center", justifyContent: "center" },
  plain: { textTransform: "none" },
  side: { alignItems: "flex-end" },
});
