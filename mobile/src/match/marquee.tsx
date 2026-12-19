import { memo, useEffect, useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { colors, fonts } from "../theme";
import type { Geometry } from "./geometry";
import { SPRITE, type Sprites } from "./sprites";

type Box = { x: number; y: number; width: number; height: number };

export function marqueeLayout(g: Geometry, options: number) {
  const rows = options > 4 ? 2 : 1;
  const width = g.width - 28 * g.u;
  const height = SPRITE.board[rows - 1];
  const top = Math.round(g.cy + (rows === 2 ? 26 : options === 2 ? 84 : -6) * g.u - height / 2);
  const left = (g.width - width) / 2;
  const first = rows === 2 ? Math.ceil(options / 2) : options;
  const inner = width - 60;
  const tileW = Math.min(SPRITE.tile.width, inner / first);
  const tileH = Math.min(tileW * 1.25, (height - 62) / rows);
  const tiles: Box[] = [];
  for (let index = 0; index < options; index++) {
    const row = index < first ? 0 : 1;
    const inRow = row ? options - first : first;
    const column = row ? index - first : index;
    const rowTop = top + height / 2 - (rows * tileH) / 2 + row * tileH;
    tiles.push({
      x: g.width / 2 + (column - (inRow - 1) / 2) * tileW - tileW / 2,
      y: rowTop,
      width: tileW,
      height: tileH,
    });
  }
  return { rows, width, height, top, left, tiles };
}

function Tile({
  box,
  value,
  legal,
  chosen,
  sprites,
  clock,
  onPress,
}: {
  box: Box;
  value: number;
  legal: boolean;
  chosen: number | null;
  sprites: Sprites;
  clock: SharedValue<number>;
  onPress: () => void;
}) {
  const press = useSharedValue(0);
  const lit = useSharedValue(0);
  const fade = useSharedValue(1);
  const deny = useSharedValue(0);
  const mine = chosen === value;

  useEffect(() => {
    lit.set(withTiming(mine ? 1 : 0, { duration: mine ? 90 : 200 }));
    fade.set(withTiming(chosen === null || mine ? 1 : 0.32, { duration: 260 }));
  }, [mine, chosen, lit, fade]);

  const body = useAnimatedStyle(() => ({
    opacity: fade.value,
    transform: [
      { translateX: deny.value * 6 },
      { scale: 1 - press.value * 0.07 + lit.value * 0.06 },
    ],
  }));
  const glow = useAnimatedStyle(() => ({
    opacity: Math.max(
      lit.value,
      press.value * 0.6,
      legal ? 0.1 + 0.08 * Math.sin(clock.value * 2.4 + value) : 0,
    ),
  }));
  const dark = useAnimatedStyle(() => ({ opacity: Math.max(lit.value, press.value * 0.6) }));
  const size = box.height * 0.66;
  const text = { fontSize: size, lineHeight: box.height, height: box.height, width: box.width };

  return (
    <Animated.View
      style={[styles.abs, { left: box.x, top: box.y, width: box.width, height: box.height }, body]}
    >
      <Pressable
        style={styles.fill}
        disabled={chosen !== null}
        onPressIn={() => {
          if (legal) press.set(withTiming(1, { duration: 60 }));
        }}
        onPressOut={() => {
          press.set(withTiming(0, { duration: 180 }));
        }}
        onPress={() => {
          if (legal) return onPress();
          deny.set(
            withSequence(
              withTiming(1, { duration: 50 }),
              withTiming(-1, { duration: 80 }),
              withTiming(0.5, { duration: 80 }),
              withTiming(0, { duration: 90 }),
            ),
          );
        }}
        accessibilityRole="button"
        accessibilityLabel={`Predict ${value}`}
        accessibilityState={{ disabled: !legal }}
      >
        <Image
          source={{ uri: sprites.tile.uri }}
          style={[styles.fill, !legal && styles.blocked]}
          resizeMode="stretch"
        />
        <Animated.Image
          source={{ uri: sprites.tileLit.uri }}
          style={[styles.fill, glow]}
          resizeMode="stretch"
        />
        <Text
          style={[styles.numeral, text, legal ? styles.ready : styles.barred]}
          allowFontScaling={false}
        >
          {value}
        </Text>
        <Animated.Text
          style={[styles.numeral, styles.abs, text, styles.chosen, dark]}
          allowFontScaling={false}
        >
          {value}
        </Animated.Text>
        {!legal && (
          <Image
            source={{ uri: sprites.ribbon.uri }}
            style={[
              styles.abs,
              {
                left: box.width / 2 - box.width * 0.62,
                top: box.height / 2 - 11,
                width: box.width * 1.24,
                height: SPRITE.ribbon.height,
                transform: [{ rotate: "-24deg" }],
              },
            ]}
            resizeMode="stretch"
          />
        )}
      </Pressable>
    </Animated.View>
  );
}

export const Marquee = memo(function Marquee({
  g,
  sprites,
  clock,
  count,
  legal,
  open,
  target,
  onPick,
}: {
  g: Geometry;
  sprites: Sprites;
  clock: SharedValue<number>;
  count: number;
  legal: number[];
  open: boolean;
  target: { x: number; y: number };
  onPick: (value: number) => void;
}) {
  const [shown, setShown] = useState({ count, legal });
  const [chosen, setChosen] = useState<number | null>(null);
  const [mounted, setMounted] = useState(false);
  const drop = useSharedValue(0);
  const swing = useSharedValue(0);
  const fly = useSharedValue(0);

  const [was, setWas] = useState(false);
  if (open && (shown.count !== count || shown.legal !== legal)) setShown({ count, legal });
  if (open !== was) {
    setWas(open);
    if (open) {
      setMounted(true);
      setChosen(null);
    }
  }

  useEffect(() => {
    if (open) {
      fly.set(0);
      drop.set(withSpring(1, { duration: 900, dampingRatio: 0.6 }));
      swing.set(
        withSequence(
          withTiming(1, { duration: 260, easing: Easing.out(Easing.quad) }),
          withSpring(0, { duration: 1400, dampingRatio: 0.3 }),
        ),
      );
      return;
    }
    fly.set(withDelay(60, withTiming(1, { duration: 560, easing: Easing.inOut(Easing.cubic) })));
    drop.set(withDelay(280, withTiming(0, { duration: 460, easing: Easing.in(Easing.back(1.3)) })));
    const timer = setTimeout(() => setMounted(false), 900);
    return () => clearTimeout(timer);
  }, [open, drop, swing, fly]);

  const layout = marqueeLayout(g, shown.count + 1);
  const pad = SPRITE.boardPad;
  const travel = layout.top + layout.height + 80;
  const board = useAnimatedStyle(() => ({
    transform: [
      { translateY: (drop.value - 1) * travel },
      { translateX: g.cx },
      { translateY: -200 },
      { rotate: `${swing.value * 2.2}deg` },
      { translateY: 200 },
      { translateX: -g.cx },
    ],
  }));
  const phase = useAnimatedStyle(() => ({
    opacity: chosen !== null ? 1 : Math.floor(clock.value * 2.6) % 2 ? 1 : 0.12,
  }));
  const counter = useAnimatedStyle(() => ({
    opacity: chosen !== null ? 1 : Math.floor(clock.value * 2.6) % 2 ? 0.12 : 1,
  }));
  const from = chosen === null ? null : layout.tiles[chosen];
  const flight = useAnimatedStyle(() => {
    if (!from) return { opacity: 0 };
    const t = fly.value;
    return {
      opacity: t <= 0 ? 0 : t > 0.92 ? (1 - t) / 0.08 : 1,
      transform: [
        { translateX: (target.x - (from.x + from.width / 2)) * t },
        { translateY: (target.y - (from.y + from.height / 2)) * t - Math.sin(t * Math.PI) * 46 },
        { scale: 1 - 0.58 * t },
        { rotate: `${Math.sin(t * Math.PI) * -10}deg` },
      ],
    };
  });

  if (!mounted) return null;
  const sprite = sprites.boards[layout.rows - 1];
  const frame = {
    left: layout.left - pad,
    top: layout.top - pad,
    width: layout.width + pad * 2,
    height: layout.height + pad * 2,
  };

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Animated.View style={[StyleSheet.absoluteFill, board]} pointerEvents="box-none">
        {[0.318, 0.682].map((at) => (
          <View
            key={at}
            style={[
              styles.chain,
              { left: layout.left + layout.width * at - 2, top: layout.top - 900, height: 904 },
            ]}
          />
        ))}
        <Image source={{ uri: sprite.board.uri }} style={[styles.abs, frame]} />
        <Animated.Image source={{ uri: sprite.bulbs[0].uri }} style={[styles.abs, frame, phase]} />
        <Animated.Image
          source={{ uri: sprite.bulbs[1].uri }}
          style={[styles.abs, frame, counter]}
        />
        {layout.tiles.map((box, value) => (
          <Tile
            key={value}
            box={box}
            value={value}
            legal={shown.legal.includes(value)}
            chosen={chosen}
            sprites={sprites}
            clock={clock}
            onPress={() => {
              setChosen(value);
              onPick(value);
            }}
          />
        ))}
      </Animated.View>
      {from && (
        <Animated.Text
          style={[
            styles.numeral,
            styles.abs,
            styles.flying,
            {
              left: from.x,
              top: from.y,
              width: from.width,
              height: from.height,
              lineHeight: from.height,
              fontSize: from.height * 0.66,
            },
            flight,
          ]}
          allowFontScaling={false}
        >
          {chosen}
        </Animated.Text>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  abs: { position: "absolute", left: 0, top: 0 },
  fill: { position: "absolute", left: 0, top: 0, width: "100%", height: "100%" },
  blocked: { opacity: 0.55 },
  chain: {
    position: "absolute",
    width: 4,
    backgroundColor: colors.goldDeep,
    borderLeftWidth: 1.2,
    borderLeftColor: colors.goldLit,
    borderRightWidth: 1,
    borderRightColor: colors.goldShade,
  },
  numeral: {
    fontFamily: fonts.display,
    textAlign: "center",
    fontVariant: ["lining-nums"],
    includeFontPadding: false,
  },
  ready: {
    color: colors.gold,
    textShadowColor: "rgba(255,190,90,0.55)",
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
  },
  barred: { color: "#4a1a18" },
  chosen: { color: "#4a0812" },
  flying: {
    color: colors.goldLit,
    textShadowColor: "rgba(255,190,90,0.9)",
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 14,
  },
});
