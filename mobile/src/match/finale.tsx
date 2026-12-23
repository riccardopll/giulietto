import { Canvas, Path, RadialGradient, Rect, usePathValue, vec } from "@shopify/react-native-skia";
import { memo, useEffect, useMemo } from "react";
import { Image, StyleSheet, View } from "react-native";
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
import { buttonSize, colors, ink, seatColors } from "../theme";
import { Badge } from "../ui/badge";
import { box } from "../ui/box";
import { Bubble } from "../ui/bubble";
import { Button } from "../ui/button";
import { riseIn } from "../ui/motion";
import { NameTag, Tag } from "../ui/tag";
import { raise, Txt } from "../ui/text";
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
    <View style={[box.column, { width: wide * u }]}>
      <View>
        <Badge size={64 * u} color={row.color} bot={row.bot} tilt={tilt} />
        <Tag s={u} size={16} style={[box.abs, { left: -11 * u, top: -9 * u }]}>
          {row.place}
        </Tag>
      </View>
      <NameTag
        name={row.you ? t.you : row.name}
        color={row.color}
        size={14 * u}
        avatar={64 * u}
        style={styles.name}
      />
    </View>
  );
}

function Invite({ u, from, tail }: { u: number; from: Standing; tail: number }) {
  return (
    <View accessible accessibilityRole="alert" accessibilityLabel={t.table.rematchAsk(from.name)}>
      <Bubble
        u={u}
        tail={tail}
        inner={[
          box.row,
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
          style={box.grow}
        >
          {t.table.rematchAsk(from.name)}
        </Txt>
      </Bubble>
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
        style={[box.abs, styles.stage, { top: g.top, height: buttons - 16 * u - g.top }, raised]}
        pointerEvents="none"
      >
        <Animated.View entering={popIn(120)} style={{ marginTop: size * 0.36 }}>
          <Badge size={size} color={champion.color} bot={champion.bot} />
          <Animated.View
            entering={popIn(420)}
            style={[
              box.abs,
              { left: size * 0.13, top: size * -0.52, width: size * 0.74, height: size * 0.74 },
            ]}
          >
            <Image source={{ uri: sprites.crown }} style={styles.crown} />
          </Animated.View>
        </Animated.View>
        <Animated.View entering={popIn(560)} style={[styles.title, { marginTop: 18 * u }]}>
          <Txt
            size={56 * u}
            color={champion.color}
            caps
            numberOfLines={1}
            adjustsFontSizeToFit
            accessibilityRole="header"
            style={raise(5)}
          >
            {`${champion.you ? t.results.youWin : t.results.wins(champion.name)}!`}
          </Txt>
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
            box.abs,
            { left: g.cx - wide / 2, bottom: g.height - buttons + 14 * u, width: wide },
          ]}
        >
          <Invite u={u} from={inviter} tail={wide - join * 0.8} />
        </Animated.View>
      )}
      <Animated.View
        entering={popIn(900)}
        style={[
          box.abs,
          box.row,
          { left: g.cx - wide / 2, top: buttons, width: wide, gap: 12 * u },
        ]}
      >
        <Button
          flex={1}
          label={t.results.home}
          color={onRematch ? colors.white : seatColors[0]}
          height={buttonSize.large * u}
          onPress={onHome}
        />
        {onRematch && (
          <Button
            flex={1.6}
            label={asked ? t.join : rematch}
            left={asked ? left : undefined}
            height={buttonSize.large * u}
            onPress={onRematch}
          />
        )}
      </Animated.View>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  fill: { position: "absolute", left: 0, top: 0, right: 0, bottom: 0 },
  stage: { left: 0, right: 0, alignItems: "center", justifyContent: "center" },
  crown: { flex: 1, width: "100%", transform: [{ rotate: "-8deg" }] },
  title: { paddingHorizontal: 20 },
  rivals: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center" },
  name: { width: "100%" },
});
