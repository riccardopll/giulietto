import {
  Canvas,
  Group,
  Path,
  RadialGradient,
  Rect,
  usePathValue,
  vec,
} from "@shopify/react-native-skia";
import { memo, useMemo } from "react";
import { Image, StyleSheet, Text, View, type ImageSourcePropType } from "react-native";
import Animated, { FadeIn, useDerivedValue } from "react-native-reanimated";
import { t } from "../strings";
import { colors, font, ink, seatColors } from "../theme";
import { Button } from "../ui/button";
import { Plate } from "../ui/panel";
import { Txt } from "../ui/text";
import type { Fx } from "./fx";
import type { Geometry } from "./layout";
import { popIn } from "./pop";
import { sprites } from "./sprites";

const FLAKES = Array.from({ length: 44 }, (_, index) => ({
  x: ((index * 173) % 101) / 101,
  y: ((index * 67) % 97) / 97,
  speed: 90 + ((index * 41) % 110),
  sway: 12 + ((index * 13) % 22),
  spin: 2 + ((index * 7) % 5),
  size: 6 + ((index * 11) % 6),
  tint: index % 4,
}));

function Confetti({ g, fx, tint }: { g: Geometry; fx: Fx; tint: number }) {
  const { clock } = fx;
  const { width, height } = g;
  const flakes = useMemo(() => FLAKES.filter((flake) => flake.tint === tint), [tint]);
  const path = usePathValue((shape) => {
    "worklet";
    const time = clock.value;
    const span = height + 60;
    for (const flake of flakes) {
      const y = ((flake.y * span + time * flake.speed) % span) - 30;
      const x = flake.x * width + Math.sin(time * 1.4 + flake.y * 9) * flake.sway;
      const angle = time * flake.spin + flake.x * 6;
      const wide = flake.size * Math.cos(angle);
      const tall = flake.size * 0.55;
      const lean = Math.sin(angle) * 3;
      shape
        .moveTo(x - wide, y - tall + lean)
        .lineTo(x + wide, y - tall - lean)
        .lineTo(x + wide, y + tall - lean)
        .lineTo(x - wide, y + tall + lean)
        .close();
    }
  });
  return <Path path={path} color={seatColors[tint]} />;
}

export type Standing = {
  id: string;
  place: number;
  name: string;
  picture: ImageSourcePropType;
  color: string;
  you: boolean;
};

export const Finale = memo(function Finale({
  g,
  fx,
  champion,
  mine,
  rows,
  busy,
  rematch,
  onRematch,
  onHome,
}: {
  g: Geometry;
  fx: Fx;
  champion: Standing | null;
  mine: boolean;
  rows: Standing[];
  busy: boolean;
  rematch: string;
  onRematch?: () => void;
  onHome: () => void;
}) {
  const { clock } = fx;
  const rays = useMemo(() => {
    let path = "";
    const reach = g.height;
    for (let index = 0; index < 10; index++) {
      const from = (index * Math.PI) / 5;
      const to = from + Math.PI / 10;
      path += `M0 0L${Math.cos(from) * reach} ${Math.sin(from) * reach}L${Math.cos(to) * reach} ${Math.sin(to) * reach}Z`;
    }
    return path;
  }, [g.height]);
  const badge = 150 * g.u;
  const middle = g.cy + 6 * g.u;
  const star = useMemo(() => {
    let path = "";
    for (let index = 0; index < 28; index++) {
      const angle = (index * Math.PI) / 14;
      const reach = (index % 2 ? 112 : 142) * g.u;
      path += `${index ? "L" : "M"}${Math.cos(angle) * reach} ${Math.sin(angle) * reach}`;
    }
    return `${path}Z`;
  }, [g.u]);
  const spin = useDerivedValue(() => [
    { translateX: g.cx },
    { translateY: middle },
    { rotate: clock.value * 0.25 },
  ]);
  const turn = useDerivedValue(() => [
    { translateX: g.cx },
    { translateY: middle },
    { rotate: -clock.value * 0.5 },
    { scale: 1 + 0.04 * Math.sin(clock.value * 5) },
  ]);
  const drop = useDerivedValue(() => [
    { translateX: g.cx },
    { translateY: middle + 9 * g.u },
    { rotate: -clock.value * 0.5 },
    { scale: 1 + 0.04 * Math.sin(clock.value * 5) },
  ]);
  const color = champion?.color ?? colors.lilac;
  const wide = Math.min(g.width - 40 * g.u, 330 * g.u);
  const tall = 62 * g.u;
  const buttons = g.floor - 108 * g.u;
  const list = middle + 212 * g.u;
  const line = Math.min(
    (rows.length > 3 ? 31 : 37) * g.u,
    (buttons - 12 * g.u - list) / Math.max(1, rows.length),
  );

  return (
    <Animated.View entering={FadeIn.duration(260)} style={styles.fill}>
      <Canvas style={styles.fill} pointerEvents="none">
        <Rect x={0} y={0} width={g.width} height={g.height}>
          <RadialGradient
            c={vec(g.cx, middle)}
            r={g.height * 0.62}
            colors={[colors.floorLight, colors.violet, colors.dusk, colors.night]}
            positions={[0, 0.3, 0.62, 1]}
          />
        </Rect>
        <Group transform={spin}>
          <Path path={rays} color={colors.white} opacity={0.07} />
        </Group>
        <Group transform={drop}>
          <Path path={star} color={ink} />
          <Path path={star} style="stroke" strokeWidth={9 * g.u} strokeJoin="round" color={ink} />
        </Group>
        <Group transform={turn}>
          <Path path={star} color={color} />
          <Path path={star} style="stroke" strokeWidth={7 * g.u} strokeJoin="round" color={ink} />
        </Group>
        {champion && [0, 1, 2, 3].map((tint) => <Confetti key={tint} g={g} fx={fx} tint={tint} />)}
      </Canvas>
      <Animated.View
        entering={popIn(120)}
        style={[styles.abs, { left: g.cx - badge / 2, top: middle - badge / 2 }]}
      >
        <View
          style={[
            styles.shade,
            { top: 12 * g.u, width: badge, height: badge, borderRadius: badge * 0.3 },
          ]}
        />
        <View
          style={[
            styles.badge,
            {
              width: badge,
              height: badge,
              borderRadius: badge * 0.3,
              backgroundColor: colors.violet,
            },
          ]}
        >
          <Image
            source={champion?.picture ?? { uri: sprites.flag }}
            style={[styles.avatar, { borderRadius: badge * 0.2 }]}
          />
        </View>
      </Animated.View>
      {champion && (
        <Animated.View
          entering={popIn(420)}
          style={[
            styles.abs,
            {
              left: g.cx - 62 * g.u,
              top: middle - badge / 2 - 92 * g.u,
              width: 124 * g.u,
              height: 124 * g.u,
            },
          ]}
        >
          <Image source={{ uri: sprites.crown }} style={styles.crown} />
        </Animated.View>
      )}
      <Animated.View
        entering={popIn(560)}
        style={[styles.abs, styles.title, { top: middle + 150 * g.u }]}
      >
        <Text
          style={[styles.titleText, { fontSize: 50 * g.u, color }]}
          numberOfLines={1}
          adjustsFontSizeToFit
          allowFontScaling={false}
          accessibilityRole="header"
        >
          {champion
            ? `${mine ? t.results.youWin : t.results.wins(champion.name)}!`
            : t.results.closed}
        </Text>
      </Animated.View>
      <View
        style={[styles.abs, styles.list, { top: list, height: buttons - 12 * g.u - list }]}
        pointerEvents="none"
      >
        {rows.map((row, index) => (
          <Animated.View
            key={row.id}
            entering={popIn(700 + index * 70)}
            style={{ height: line, width: 250 * g.u, paddingVertical: 2 * g.u }}
          >
            <Plate
              color={row.color}
              radius={line * 0.42}
              rim={2.5}
              style={styles.grow}
              inner={[styles.row, styles.grow, { paddingHorizontal: 8 * g.u, gap: 7 * g.u }]}
            >
              <Txt size={line * 0.54} color={colors.lilac} center style={{ width: 16 * g.u }}>
                {row.place}
              </Txt>
              <Image
                source={row.picture}
                style={{
                  width: line * 0.66,
                  height: line * 0.66,
                  borderRadius: line * 0.2,
                  backgroundColor: row.color,
                }}
              />
              <Txt
                size={line * 0.52}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.7}
                style={styles.grow}
              >
                {row.you ? t.you : row.name}
              </Txt>
            </Plate>
          </Animated.View>
        ))}
      </View>
      <Animated.View
        entering={popIn(900)}
        style={[
          styles.abs,
          styles.row,
          { left: g.cx - wide / 2, top: buttons, width: wide, gap: 12 * g.u },
        ]}
      >
        <Button
          flex={1}
          label={t.results.home}
          color={onRematch ? colors.white : seatColors[0]}
          height={tall}
          text={(onRematch ? 22 : 28) * g.u}
          disabled={busy}
          onPress={onHome}
        />
        {onRematch && (
          <Button
            flex={1.6}
            label={rematch}
            height={tall}
            text={26 * g.u}
            busy={busy}
            onPress={onRematch}
          />
        )}
      </Animated.View>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  abs: { position: "absolute" },
  fill: { position: "absolute", left: 0, top: 0, right: 0, bottom: 0 },
  shade: { position: "absolute", backgroundColor: ink },
  badge: { borderWidth: 7, borderColor: ink, padding: 6 },
  avatar: { flex: 1, width: "100%" },
  crown: { flex: 1, width: "100%", transform: [{ rotate: "-8deg" }] },
  title: { left: 20, right: 20, alignItems: "center" },
  titleText: {
    fontFamily: font,
    textTransform: "uppercase",
    textShadowColor: ink,
    textShadowOffset: { width: 0, height: 5 },
    textShadowRadius: 0.01,
  },
  list: { left: 0, right: 0, alignItems: "center", justifyContent: "center" },
  row: { flexDirection: "row", alignItems: "center" },
  grow: { flex: 1 },
});
