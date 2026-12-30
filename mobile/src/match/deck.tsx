import { Canvas, Group, LinearGradient, Path, vec } from "@shopify/react-native-skia";
import * as Haptics from "expo-haptics";
import { memo, useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import { cardFaces } from "../assets";
import { useSweep } from "../clock";
import { t } from "../strings";
import { colors, fade, ink, seatColors } from "../theme";
import { box } from "../ui/box";
import { CardFace } from "../ui/card-face";
import { popOut as fadeAway, fadeIn, popIn as settle } from "../ui/motion";
import { Txt } from "../ui/text";
import { useStable } from "./stable";
import { Card } from "./card";
import type { Fx } from "./fx";
import { cardSize, type Geometry, type Pose } from "./layout";

const BELOW = 31;
const CARDS = 78;
const SIDE = 16;
const GAP = 16;
const TAIL = 4;
const SCALE = { height: 50, body: 22, head: 40, point: 26, round: 3, rim: 3, drop: 3 };
const SHADES = [colors.tile, colors.skyPink, seatColors[0]];
const GLINT = [0, 0.6, 0].map((alpha) => fade(colors.white, alpha));
const SHEEN = { width: 44, slant: 0.5, wait: 1.3 };
const GROW = { delay: 100, duration: 620, easing: Easing.out(Easing.cubic) };
const ignore = () => {};

type Pile = { cards: number[]; name: string };
type Spot = { x: number; y: number; width: number };

function scaleTop(g: Geometry) {
  return g.cy + g.radius + BELOW * g.u;
}

function Shown({
  g,
  fx,
  card,
  spot,
  look,
  onTap,
}: {
  g: Geometry;
  fx: Fx;
  card: number;
  spot: Spot;
  look?: Partial<Pose>;
  onTap?: (card: number | null) => void;
}) {
  const size = cardSize(g);
  const rest = { x: spot.x, y: spot.y, rot: 0, scale: spot.width / size.width, face: true };
  const pose: Pose = {
    ...rest,
    z: 1,
    lift: 0,
    glow: false,
    dim: false,
    gone: false,
    delay: 0,
    kind: "hand",
    ...look,
  };
  return (
    <Card
      card={card}
      width={size.width}
      height={size.height}
      pose={pose}
      spawn={rest}
      seat={0}
      color={seatColors[0]}
      fx={fx}
      hand={false}
      peek={!!onTap}
      ready={false}
      line={0}
      onTap={onTap ?? ignore}
      onDrop={ignore}
      onHold={ignore}
      onOut={ignore}
      onLand={ignore}
    />
  );
}

function Sheen({ u, from, to }: { u: number; from: number; to: number }) {
  const height = SCALE.body * u;
  const slant = height * SHEEN.slant;
  const band = SHEEN.width * u;
  const width = band + slant;
  const passed = useSweep(SHEEN.wait);
  const move = useAnimatedStyle(() => ({
    opacity: Math.sin(passed.value * Math.PI),
    transform: [{ translateX: (to - from - width) * passed.value }],
  }));
  return (
    <Animated.View
      style={[
        box.abs,
        { left: from, top: ((SCALE.height - SCALE.body) / 2) * u, width, height },
        move,
      ]}
    >
      <Canvas style={styles.fill}>
        <Path path={`M${slant} 0L${width} 0L${band} ${height}L0 ${height}Z`}>
          <LinearGradient
            start={vec(slant / 2, 0)}
            end={vec(slant / 2 + band, 0)}
            colors={GLINT}
            transform={[{ skewX: -SHEEN.slant }]}
          />
        </Path>
      </Canvas>
    </Animated.View>
  );
}

function Scale({ g }: { g: Geometry }) {
  const { u } = g;
  const height = SCALE.height * u;
  const edge = (SCALE.round + SCALE.rim) * u;
  const left = SIDE * u + edge;
  const right = g.width - SIDE * u - edge;
  const point = SCALE.point * u;
  const neck = right - point;
  const y = height / 2;
  const [body, head] = [SCALE.body, SCALE.head].map((tall) => (tall / 2 - SCALE.round) * u);
  const grown = useSharedValue(0);
  useEffect(() => {
    grown.set(withDelay(GROW.delay, withTiming(1, GROW)));
  }, [grown]);
  const path = useDerivedValue(() => {
    const at = left + (neck - left) * grown.value;
    return `M${left} ${y - body}L${at} ${y - body}L${at} ${y - head}L${at + point} ${y}L${at} ${y + head}L${at} ${y + body}L${left} ${y + body}Z`;
  });
  const outline = { path, style: "stroke", strokeJoin: "round", color: ink } as const;
  const label = { position: "absolute", top: 0 } as const;
  const line = { lineHeight: height };
  return (
    <Animated.View
      entering={fadeIn(GROW.delay)}
      pointerEvents="none"
      style={[box.abs, { left: 0, right: 0, top: scaleTop(g), height }]}
    >
      <Canvas style={styles.fill}>
        <Path {...outline} strokeWidth={edge * 2} transform={[{ translateY: SCALE.drop * u }]} />
        <Path {...outline} strokeWidth={edge * 2} />
        <Group>
          <LinearGradient start={vec(left, 0)} end={vec(right, 0)} colors={SHADES} />
          <Path path={path} />
          <Path path={path} style="stroke" strokeJoin="round" strokeWidth={SCALE.round * 2 * u} />
        </Group>
      </Canvas>
      <Sheen u={u} from={left} to={neck + point * 0.3} />
      <Animated.View entering={settle(220)} style={[label, { left: left + 7 * u }]}>
        <Txt size={14 * u} style={line}>
          {t.tutorial.weakest}
        </Txt>
      </Animated.View>
      <Animated.View entering={settle(620)} style={[label, { right: g.width - neck + 1 * u }]}>
        <Txt size={14 * u} color={ink} style={line}>
          {t.tutorial.strongest}
        </Txt>
      </Animated.View>
    </Animated.View>
  );
}

function Row({ g, fx, piles }: { g: Geometry; fx: Fx; piles: Pile[] }) {
  const { u } = g;
  const [picked, setPicked] = useState<number | null>(null);
  const onTap = useStable((card: number | null) => {
    Haptics.selectionAsync();
    setPicked(picked === card ? null : card);
  });
  const last = piles.length - 1;
  const gap = GAP * u;
  const width = (g.width - SIDE * 2 * u - gap * last) / piles.length;
  const y = scaleTop(g) + CARDS * u + width * 0.8;
  const at = (order: number) => g.cx + (order - last / 2) * (width + gap);
  return (
    <>
      {piles.map((pile, order) => {
        const spot = { x: at(order), y, width };
        const [top, ...behind] = pile.cards;
        const open = picked === top;
        const look = open
          ? { x: spot.x + (g.cx - spot.x) * 0.6, scale: 1 / 1.1, lift: 1 }
          : undefined;
        return (
          <Animated.View
            key={pile.name}
            entering={settle(160 + order * 110)}
            pointerEvents="box-none"
            style={[styles.fill, { transformOrigin: [spot.x, y, 0], zIndex: open ? 2 : 0 }]}
          >
            <Txt
              size={16 * u}
              center
              numberOfLines={1}
              style={[
                box.abs,
                {
                  left: spot.x - (width + gap) / 2,
                  width: width + gap,
                  top: y + width * 0.8 + 9 * u,
                },
              ]}
            >
              {pile.name}
            </Txt>
            {behind.map((card, index) => (
              <View
                key={card}
                pointerEvents="none"
                style={[
                  box.abs,
                  { left: spot.x - width / 2, top: y - width * 0.8 - (index + 1) * TAIL * u },
                  { zIndex: -index - 1 },
                ]}
              >
                <CardFace face={cardFaces[card]} width={width} />
              </View>
            ))}
            <Shown g={g} fx={fx} card={top} spot={spot} look={look} onTap={onTap} />
          </Animated.View>
        );
      })}
    </>
  );
}

function ranks() {
  const names = t.cards.ranks;
  return [
    { cards: [21], name: names[1] },
    { cards: [27, 26, 25, 24], name: t.tutorial.numbers },
    { cards: [28], name: names[8] },
    { cards: [29], name: names[9] },
    { cards: [30], name: names[10] },
  ];
}

function suits() {
  return t.cards.suits.map((name, suit) => ({ cards: [suit * 10 + 1], name }));
}

export const Strength = memo(function Strength({
  g,
  fx,
  of,
}: {
  g: Geometry;
  fx: Fx;
  of: "ranks" | "suits";
}) {
  return (
    <Animated.View exiting={fadeAway()} pointerEvents="box-none" style={styles.fill}>
      <Scale g={g} />
      <Animated.View key={of} exiting={fadeAway()} pointerEvents="box-none" style={styles.fill}>
        <Row g={g} fx={fx} piles={of === "ranks" ? ranks() : suits()} />
      </Animated.View>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFill },
});
