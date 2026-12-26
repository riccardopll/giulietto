import { Canvas, LinearGradient, RoundedRect, vec } from "@shopify/react-native-skia";
import * as Haptics from "expo-haptics";
import { memo, useEffect, useState, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { clock, useNudge } from "../clock";
import { t } from "../strings";
import { colors, fade, seatColors, smooth } from "../theme";
import { box } from "../ui/box";
import { cardShape } from "../ui/card-face";
import { popOut as fadeAway, popIn as settle } from "../ui/motion";
import { Outlined, Txt } from "../ui/text";
import { useStable } from "./stable";
import { Card } from "./card";
import type { Fx } from "./fx";
import { cardSize, type Geometry, type Pose } from "./layout";
import { popIn } from "./pop";

const MIDDLE = 162;
const SIDE = 16;
const RANKS = 10;
const CUPS = 2;
const RANK_WIDTH = 100;
const ACE_ROOM = 70;
const ARCH = 22;
const LEAN = 7;
const RISE = 16;
const WAVE = { start: 1.1, step: 0.13, span: 0.52, rest: 0.9 };
const LOOP = (RANKS - 1) * WAVE.step + WAVE.span + WAVE.rest;
const STRONGEST_FIRST = [3, 2, 1, 0];
const SUIT_GAP = 16;
const SIGN = 40;
const SIGN_MS = 260;
const ignore = () => {};

type Spot = { x: number; y: number; rot: number; width: number };

function usePick() {
  const [picked, setPicked] = useState<number | null>(null);
  const onTap = useStable((card: number | null) => {
    Haptics.selectionAsync();
    setPicked(picked === card ? null : card);
  });
  return { picked, onTap };
}

function Shown({
  g,
  fx,
  card,
  spot,
  open,
  onTap,
}: {
  g: Geometry;
  fx: Fx;
  card: number;
  spot: Spot;
  open: boolean;
  onTap: (card: number | null) => void;
}) {
  const size = cardSize(g);
  const rest = { x: spot.x, y: spot.y, rot: spot.rot, scale: spot.width / size.width, face: true };
  const pose: Pose = {
    ...rest,
    ...(open && {
      x: spot.x + (g.cx - spot.x) * 0.6,
      y: g.floor - MIDDLE * g.u,
      rot: 0,
      scale: 1 / 1.1,
    }),
    z: 1,
    lift: open ? 1 : 0,
    glow: false,
    dim: false,
    gone: false,
    delay: 0,
    kind: "hand",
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
      peek
      ready={false}
      line={0}
      onTap={onTap}
      onDrop={ignore}
      onHold={ignore}
      onOut={ignore}
    />
  );
}

function Wave({
  spot,
  order,
  born,
  power,
  u,
  children,
}: {
  spot: Spot;
  order: number;
  born: SharedValue<number>;
  power: SharedValue<number>;
  u: number;
  children: ReactNode;
}) {
  const lit = useDerivedValue(() => {
    const time = clock.value - born.value;
    const at = time < 0 ? 0 : ((time % LOOP) - order * WAVE.step) / WAVE.span;
    return at > 0 && at < 1 ? Math.sin(at * Math.PI) * power.value : 0;
  });
  const lift = useAnimatedStyle(() => ({ transform: [{ translateY: -RISE * u * lit.value }] }));
  const glow = useAnimatedStyle(() => ({ opacity: lit.value }));
  const { thick, radius } = cardShape(spot.width);
  const reach = 6 * thick;
  const width = spot.width + reach * 2;
  const height = spot.width * 1.6 + reach * 2;
  return (
    <Animated.View pointerEvents="box-none" style={[styles.fill, lift]}>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.ring,
          {
            left: spot.x - width / 2,
            top: spot.y - height / 2,
            width,
            height,
            borderRadius: radius + reach,
            transform: [{ rotate: `${spot.rot}deg` }],
          },
          glow,
        ]}
      />
      {children}
    </Animated.View>
  );
}

function Scale({ g }: { g: Geometry }) {
  const { u } = g;
  const height = 24 * u;
  const line = 4 * u;
  const [width, setWidth] = useState(0);
  return (
    <Animated.View
      entering={settle(700)}
      pointerEvents="none"
      style={[
        box.abs,
        box.row,
        { left: SIDE * u, right: SIDE * u, top: g.barY - height / 2, height, gap: 10 * u },
      ]}
    >
      <Txt size={17 * u}>{t.tutorial.weakest}</Txt>
      <View style={box.grow} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
        <Canvas style={{ height: line }}>
          <RoundedRect x={0} y={0} width={width} height={line} r={line / 2}>
            <LinearGradient
              start={vec(0, 0)}
              end={vec(width, 0)}
              colors={[fade(colors.white, 0.25), seatColors[0]]}
            />
          </RoundedRect>
        </Canvas>
      </View>
      <Txt size={17 * u} color={seatColors[0]}>
        {t.tutorial.strongest}
      </Txt>
    </Animated.View>
  );
}

export const Ranks = memo(function Ranks({ g, fx }: { g: Geometry; fx: Fx }) {
  const { u } = g;
  const { picked, onTap } = usePick();
  const born = useSharedValue(Infinity);
  const power = useSharedValue(1);
  useEffect(() => born.set(clock.get() + WAVE.start), [born]);
  useEffect(
    () => power.set(withTiming(picked === null ? 1 : 0, { duration: 160 })),
    [picked, power],
  );
  const width = RANK_WIDTH * u;
  const reach = (g.width - SIDE * 2 * u - width) / 2;
  const step = (reach * 2 - ACE_ROOM * u) / (RANKS - 2);
  return (
    <Animated.View exiting={fadeAway()} pointerEvents="box-none" style={styles.fill}>
      <Scale g={g} />
      {Array.from({ length: RANKS }, (_, order) => {
        const card = CUPS * 10 + 1 + order;
        const off = order ? 1 - ((RANKS - 1 - order) * step) / reach : -1;
        const spot = {
          x: g.cx + off * reach,
          y: g.floor - (MIDDLE - off * off * ARCH) * u,
          rot: off * LEAN,
          width,
        };
        const open = picked === card;
        return (
          <Animated.View
            key={card}
            entering={settle(120 + order * 55)}
            pointerEvents="box-none"
            style={[
              styles.fill,
              { transformOrigin: [spot.x, spot.y, 0], zIndex: open ? RANKS + 1 : order },
            ]}
          >
            <Wave spot={spot} order={order} born={born} power={power} u={u}>
              <Shown g={g} fx={fx} card={card} spot={spot} open={open} onTap={onTap} />
            </Wave>
          </Animated.View>
        );
      })}
    </Animated.View>
  );
});

function Beats({ x, y, u, order }: { x: number; y: number; u: number; order: number }) {
  const sway = useNudge(1.6 + order * 0.18);
  const move = useAnimatedStyle(() => ({
    transform: [{ translateX: 4 * u * sway.value }],
  }));
  return (
    <Animated.View
      entering={popIn(300 + order * SIGN_MS)}
      pointerEvents="none"
      style={[
        styles.sign,
        { left: x - (SIGN / 2) * u, top: y - (SIGN / 2) * u, width: SIGN * u, height: SIGN * u },
      ]}
    >
      <Animated.View style={move}>
        <Outlined size={30 * u} color={seatColors[0]} rim={3 * u}>
          {">"}
        </Outlined>
      </Animated.View>
    </Animated.View>
  );
}

export const Suits = memo(function Suits({ g, fx }: { g: Geometry; fx: Fx }) {
  const { u } = g;
  const { picked, onTap } = usePick();
  const last = STRONGEST_FIRST.length - 1;
  const gap = SUIT_GAP * u;
  const width = (g.width - SIDE * 2 * u - gap * last) / STRONGEST_FIRST.length;
  const y = g.floor - MIDDLE * u;
  const at = (order: number) => g.cx + (order - last / 2) * (width + gap);
  return (
    <Animated.View exiting={fadeAway()} pointerEvents="box-none" style={styles.fill}>
      {STRONGEST_FIRST.map((suit, order) => {
        const card = suit * 10 + 1;
        const spot = { x: at(order), y, rot: 0, width };
        const open = picked === card;
        return (
          <Animated.View
            key={suit}
            entering={settle(160 + order * 110)}
            pointerEvents="box-none"
            style={[styles.fill, { transformOrigin: [spot.x, y, 0], zIndex: open ? 2 : 0 }]}
          >
            <Txt
              size={17 * u}
              center
              style={[
                box.abs,
                {
                  left: spot.x - (width + gap) / 2,
                  width: width + gap,
                  top: y + width * 0.8 + 9 * u,
                },
              ]}
            >
              {t.cards.suits[suit]}
            </Txt>
            <Shown g={g} fx={fx} card={card} spot={spot} open={open} onTap={onTap} />
          </Animated.View>
        );
      })}
      {STRONGEST_FIRST.slice(1).map((suit, order) => (
        <Beats key={suit} x={at(order + 0.5)} y={y} u={u} order={order} />
      ))}
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFill },
  ring: { position: "absolute", backgroundColor: seatColors[0], ...smooth },
  sign: { position: "absolute", zIndex: 1, alignItems: "center", justifyContent: "center" },
});
