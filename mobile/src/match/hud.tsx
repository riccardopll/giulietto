import { memo } from "react";
import { Image, StyleSheet, View } from "react-native";
import Animated from "react-native-reanimated";
import { t } from "../strings";
import { colors } from "../theme";
import { Button, Spinner } from "../ui/button";
import { popIn, popOut } from "../ui/motion";
import { Plate } from "../ui/panel";
import { Outlined, Txt } from "../ui/text";
import type { Geometry } from "./layout";
import { glyphs, sprites } from "./sprites";

export const Hud = memo(function Hud({
  g,
  spectators,
  connection,
  onLeave,
}: {
  g: Geometry;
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
    </>
  );
});

const styles = StyleSheet.create({
  abs: { position: "absolute" },
  side: { alignItems: "flex-end" },
  row: { flexDirection: "row", alignItems: "center" },
});
