import { Canvas, Path, RadialGradient, Rect, usePathValue, vec } from "@shopify/react-native-skia";
import { memo, useEffect, useMemo } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { REMATCH_INVITE_MS } from "../../../src/shared/rematch";
import { isCalm } from "../clock";
import { t } from "../strings";
import { colors, font, ink, seatColors } from "../theme";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { riseIn } from "../ui/motion";
import { Panel, Plate } from "../ui/panel";
import { Txt } from "../ui/text";
import type { Fx } from "./fx";
import type { Geometry } from "./layout";
import { popIn, popOut } from "./pop";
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

const LIFT = { duration: 260, easing: Easing.out(Easing.cubic) };
const TILT = [-4, 3, -3, 4, -3];

export type Standing = {
  id: string;
  place: number;
  name: string;
  bot: boolean;
  color: string;
  you: boolean;
};

function Rival({ u, row, wide, tilt }: { u: number; row: Standing; wide: number; tilt: number }) {
  return (
    <View style={[styles.column, { width: wide * u }]}>
      <View>
        <Badge size={64 * u} color={row.color} bot={row.bot} tilt={tilt} />
        <View
          style={[
            styles.abs,
            styles.place,
            { left: -11 * u, top: -9 * u, borderRadius: 10 * u, padding: 3 * u },
          ]}
        >
          <View
            style={[
              styles.placeFace,
              { minWidth: 20 * u, borderRadius: 7 * u, paddingHorizontal: 5 * u },
            ]}
          >
            <Txt size={16 * u} color={ink} center>
              {row.place}
            </Txt>
          </View>
        </View>
      </View>
      <Plate
        color={row.color}
        radius={9 * u}
        rim={2}
        style={[styles.name, { marginTop: -4 * u }]}
        inner={{ paddingHorizontal: 5 * u, paddingVertical: 2 * u }}
      >
        <Txt size={14 * u} center numberOfLines={1}>
          {row.you ? t.you : row.name}
        </Txt>
      </Plate>
    </View>
  );
}

function Invite({ u, from, tail }: { u: number; from: Standing; tail: number }) {
  const size = 24 * u;
  const point = { left: tail - size / 2, width: size, height: size, borderRadius: 4 * u };
  return (
    <View accessible accessibilityRole="alert" accessibilityLabel={t.table.rematchAsk(from.name)}>
      <View style={[styles.abs, styles.point, point, { bottom: -7 * u, backgroundColor: ink }]} />
      <Panel
        color={colors.paper}
        radius={20 * u}
        drop={4 * u}
        inner={[
          styles.row,
          { gap: 11 * u, paddingLeft: 10 * u, paddingRight: 14 * u, paddingVertical: 7 * u },
        ]}
      >
        <Badge size={42 * u} color={from.color} bot={from.bot} tilt={-4} />
        <Txt
          size={20 * u}
          color={ink}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.6}
          style={styles.grow}
        >
          {t.table.rematchAsk(from.name)}
        </Txt>
      </Panel>
      <View
        style={[styles.abs, styles.point, point, { bottom: 0, backgroundColor: colors.paper }]}
      />
    </View>
  );
}

export const Finale = memo(function Finale({
  g,
  fx,
  champion,
  rows,
  rematch,
  inviter,
  until,
  onRematch,
  onHome,
}: {
  g: Geometry;
  fx: Fx;
  champion: Standing;
  rows: Standing[];
  rematch: string;
  inviter: Standing | null;
  until: number;
  onRematch?: () => void;
  onHome: () => void;
}) {
  const { u } = g;
  const wide = Math.min(g.width - 40 * u, 330 * u);
  const buttons = g.floor - 108 * u;
  const label = 98;
  const gap = 10 * u;
  const size = (rows.length > 3 ? 160 : 184) * u;
  const join = (wide - 12 * u) / 2.6;
  const asked = !!inviter && !!onRematch;
  const lift = useSharedValue(asked ? 1 : 0);
  const left = useSharedValue(0);
  useEffect(() => {
    lift.set(withTiming(asked ? 1 : 0, isCalm() ? { duration: 0 } : LIFT));
  }, [asked, lift]);
  useEffect(() => {
    const remaining = Math.max(0, until - Date.now());
    left.set(Math.min(1, remaining / REMATCH_INVITE_MS));
    left.set(withTiming(0, { duration: remaining, easing: Easing.linear }));
  }, [until, left]);
  const raised = useAnimatedStyle(() => ({
    transform: [{ translateY: -38 * u * lift.value }],
  }));

  return (
    <Animated.View entering={FadeIn.duration(260)} style={styles.fill}>
      <Canvas style={styles.fill} pointerEvents="none">
        <Rect x={0} y={0} width={g.width} height={g.height}>
          <RadialGradient
            c={vec(g.cx, g.height * 0.36)}
            r={g.height * 0.62}
            colors={[colors.floorLight, colors.violet, colors.dusk, colors.night]}
            positions={[0, 0.3, 0.62, 1]}
          />
        </Rect>
        {champion.you &&
          [0, 1, 2, 3].map((tint) => <Confetti key={tint} g={g} fx={fx} tint={tint} />)}
      </Canvas>
      <Animated.View
        style={[styles.abs, styles.stage, { top: g.top, height: buttons - 16 * u - g.top }, raised]}
        pointerEvents="none"
      >
        <Animated.View entering={popIn(120)} style={{ marginTop: size * 0.36 }}>
          <Badge size={size} color={champion.color} bot={champion.bot} />
          <Animated.View
            entering={popIn(420)}
            style={[
              styles.abs,
              { left: size * 0.13, top: size * -0.52, width: size * 0.74, height: size * 0.74 },
            ]}
          >
            <Image source={{ uri: sprites.crown }} style={styles.crown} />
          </Animated.View>
        </Animated.View>
        <Animated.View entering={popIn(560)} style={[styles.title, { marginTop: 18 * u }]}>
          <Text
            style={[styles.titleText, { fontSize: 56 * u, color: champion.color }]}
            numberOfLines={1}
            adjustsFontSizeToFit
            allowFontScaling={false}
            accessibilityRole="header"
          >
            {`${champion.you ? t.results.youWin : t.results.wins(champion.name)}!`}
          </Text>
        </Animated.View>
        <View
          style={[
            styles.rivals,
            { marginTop: 32 * u, gap, rowGap: 18 * u, width: 3 * (label * u + gap) },
          ]}
        >
          {rows.map((row, index) => (
            <Animated.View key={row.id} entering={popIn(700 + index * 70)}>
              <Rival u={u} row={row} wide={label} tilt={TILT[index % TILT.length]} />
            </Animated.View>
          ))}
        </View>
      </Animated.View>
      {asked && (
        <Animated.View
          entering={riseIn()}
          exiting={popOut()}
          style={[
            styles.abs,
            { left: g.cx - wide / 2, bottom: g.height - buttons + 14 * u, width: wide },
          ]}
        >
          <Invite u={u} from={inviter} tail={wide - join * 0.8} />
        </Animated.View>
      )}
      <Animated.View
        entering={popIn(900)}
        style={[
          styles.abs,
          styles.row,
          { left: g.cx - wide / 2, top: buttons, width: wide, gap: 12 * u },
        ]}
      >
        <Button
          flex={1}
          label={t.results.home}
          color={onRematch ? colors.white : seatColors[0]}
          height={62 * u}
          text={(onRematch ? 22 : 28) * u}
          onPress={onHome}
        />
        {onRematch && (
          <Button
            flex={1.6}
            label={asked ? t.join : rematch}
            left={asked ? left : undefined}
            height={62 * u}
            text={26 * u}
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
  stage: { left: 0, right: 0, alignItems: "center", justifyContent: "center" },
  crown: { flex: 1, width: "100%", transform: [{ rotate: "-8deg" }] },
  title: { paddingHorizontal: 20 },
  titleText: {
    fontFamily: font,
    textTransform: "uppercase",
    textShadowColor: ink,
    textShadowOffset: { width: 0, height: 5 },
    textShadowRadius: 0.01,
  },
  rivals: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center" },
  column: { alignItems: "center" },
  place: { backgroundColor: ink },
  placeFace: { backgroundColor: colors.lilac },
  name: { width: "100%" },
  point: { transform: [{ rotate: "45deg" }] },
  grow: { flex: 1 },
  row: { flexDirection: "row", alignItems: "center" },
});
