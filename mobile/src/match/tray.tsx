import { memo } from "react";
import { Image, Pressable, StyleSheet } from "react-native";
import Animated, { useAnimatedStyle } from "react-native-reanimated";
import { PHRASES, type EmoteId } from "../../../src/shared/emotes";
import { t } from "../strings";
import { colors, ink } from "../theme";
import { box } from "../ui/box";
import { Panel } from "../ui/panel";
import { Tap } from "../ui/tap";
import { Txt } from "../ui/text";
import type { Fx } from "./fx";
import type { Geometry } from "./layout";
import { popIn, popOut } from "./pop";
import { sprites } from "./sprites";
import { TUNING } from "./tuning";

const TOP = 262;
const EDGE = 16;
const GAP = 8;
const TALL = 44;
const RIM = 3.5;
const DROP = 4;

export function EmoteButton({
  g,
  open,
  onPress,
}: {
  g: Geometry;
  open: boolean;
  onPress: () => void;
}) {
  const { u } = g;
  const size = 40 * u;
  return (
    <Animated.View
      entering={popIn(300)}
      exiting={popOut()}
      style={[box.abs, { right: 14 * u, top: g.rail.y - size / 2 }]}
    >
      <Tap onPress={onPress} instant>
        <Image
          source={{ uri: open ? sprites.chatOn : sprites.chat }}
          style={{ width: size, height: size }}
        />
      </Tap>
    </Animated.View>
  );
}

export const Tray = memo(function Tray({
  g,
  fx,
  open,
  onSend,
  onClose,
}: {
  g: Geometry;
  fx: Fx;
  open: boolean;
  onSend: (id: EmoteId) => void;
  onClose: () => void;
}) {
  const { u } = g;
  const gap = GAP * u;
  const left = EDGE * u - gap / 2;
  const width = (g.width - left * 2) / 3;
  const rise = useAnimatedStyle(() => ({
    opacity: fx.menu.value,
    transform: [{ translateY: (1 - fx.menu.value) * TUNING.menuShiftPt }],
  }));
  return (
    <>
      {open && <Pressable style={styles.fill} onPressIn={onClose} />}
      <Animated.View
        pointerEvents={open ? "box-none" : "none"}
        style={[styles.grid, { left, right: left, top: g.floor - TOP * u }, rise]}
      >
        {PHRASES.map((id) => (
          <Tap key={id} onPress={() => onSend(id)} instant inner={{ width, padding: gap / 2 }}>
            <Panel
              color={colors.paper}
              radius={14 * u}
              rim={RIM * u}
              drop={DROP * u}
              inner={[box.middle, { height: (TALL - RIM * 2) * u }]}
            >
              <Txt size={16 * u} color={ink} numberOfLines={1}>
                {t.emotes[id]}
              </Txt>
            </Panel>
          </Tap>
        ))}
      </Animated.View>
    </>
  );
});

const styles = StyleSheet.create({
  fill: { position: "absolute", left: 0, top: 0, right: 0, bottom: 0 },
  grid: { position: "absolute", flexDirection: "row", flexWrap: "wrap" },
});
