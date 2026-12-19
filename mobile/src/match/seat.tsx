import { memo, useEffect } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  ZoomIn,
  ZoomOut,
  type SharedValue,
} from "react-native-reanimated";
import type { AvatarId } from "../../../src/shared/avatars";
import { colors, fonts } from "../theme";
import type { Geometry } from "./geometry";
import { SPRITE, type Sprite, type Sprites } from "./sprites";

const POP = { duration: 520, dampingRatio: 0.42 };

function Sprited({ sprite, scale = 1 }: { sprite: Sprite; scale?: number }) {
  return (
    <Image
      source={{ uri: sprite.uri }}
      style={{ width: sprite.width * scale, height: sprite.height * scale }}
    />
  );
}

const FALL = [
  { x: -16, y: 44, turn: -160 },
  { x: 9, y: 58, turn: 220 },
  { x: -5, y: 70, turn: 120 },
  { x: 20, y: 48, turn: -260 },
];

function Petal({
  fall,
  drop,
  sprite,
}: {
  fall: (typeof FALL)[number];
  drop: SharedValue<number>;
  sprite: Sprite;
}) {
  const style = useAnimatedStyle(() => {
    const t = drop.value;
    return {
      opacity: t <= 0 ? 0 : t < 0.7 ? 1 : (1 - t) / 0.3,
      transform: [
        { translateX: fall.x * t + Math.sin(t * 7 + fall.y) * 5 },
        { translateY: fall.y * t * t + 6 * t },
        { rotate: `${fall.turn * t}deg` },
      ],
    };
  });
  return (
    <Animated.Image
      source={{ uri: sprite.uri }}
      style={[styles.abs, { left: -5, top: -6, width: sprite.width, height: sprite.height }, style]}
    />
  );
}

const Rose = memo(function Rose({
  sprites,
  wilted,
  index,
  size,
}: {
  sprites: Sprites;
  wilted: boolean;
  index: number;
  size: number;
}) {
  const wilt = useSharedValue(0);
  const drop = useSharedValue(0);
  const shake = useSharedValue(0);

  useEffect(() => {
    if (!wilted) {
      wilt.set(withTiming(0, { duration: 200 }));
      drop.set(0);
      return;
    }
    const wait = index * 170;
    shake.set(
      withDelay(
        wait,
        withSequence(
          withTiming(1, { duration: 70 }),
          withTiming(-1, { duration: 90 }),
          withTiming(0.6, { duration: 90 }),
          withTiming(0, { duration: 110 }),
        ),
      ),
    );
    wilt.set(
      withDelay(wait + 120, withTiming(1, { duration: 640, easing: Easing.out(Easing.quad) })),
    );
    drop.set(
      withDelay(wait + 160, withTiming(1, { duration: 1050, easing: Easing.out(Easing.quad) })),
    );
  }, [wilted, index, wilt, drop, shake]);

  const lean = index % 2 ? 1 : -1;
  const head = useAnimatedStyle(() => ({
    transform: [
      { translateX: shake.value * 3 },
      { translateY: wilt.value * 5 },
      { rotate: `${wilt.value * 46 * lean}deg` },
      { scale: 1 - wilt.value * 0.14 },
    ],
  }));
  const fresh = useAnimatedStyle(() => ({ opacity: 1 - wilt.value }));
  const dead = useAnimatedStyle(() => ({ opacity: wilt.value }));
  const scale = size / SPRITE.rose;

  return (
    <Animated.View
      entering={ZoomIn.springify(520)
        .dampingRatio(0.5)
        .delay(200 + index * 90)}
      exiting={ZoomOut.duration(240)}
      style={{ width: size * 0.78, height: size, alignItems: "center", justifyContent: "center" }}
    >
      <Animated.View style={head}>
        <Animated.View style={fresh}>
          <Sprited sprite={sprites.rose} scale={scale} />
        </Animated.View>
        <Animated.View style={[styles.abs, dead]}>
          <Sprited sprite={sprites.wilt} scale={scale} />
        </Animated.View>
      </Animated.View>
      <View style={styles.abs}>
        {FALL.map((fall) => (
          <Petal key={fall.y} fall={fall} drop={drop} sprite={sprites.petal} />
        ))}
      </View>
    </Animated.View>
  );
});

const SPARKS = [
  { x: -40, y: -16, wait: 0 },
  { x: 38, y: -22, wait: 90 },
  { x: -34, y: 20, wait: 180 },
  { x: 42, y: 14, wait: 60 },
];

function Spark({ at, sprite }: { at: (typeof SPARKS)[number]; sprite: Sprite }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(
      withDelay(
        at.wait,
        withRepeat(
          withSequence(withTiming(1, { duration: 420 }), withTiming(0, { duration: 520 })),
          3,
        ),
      ),
    );
  }, [t, at.wait]);
  const style = useAnimatedStyle(() => ({
    opacity: t.value,
    transform: [
      { translateX: at.x },
      { translateY: at.y },
      { scale: 0.25 + t.value * 0.6 },
      { rotate: `${t.value * 50}deg` },
    ],
  }));
  return (
    <Animated.Image
      source={{ uri: sprite.uri }}
      style={[styles.abs, { left: -12, top: -12, width: 24, height: 24 }, style]}
    />
  );
}

const Plaque = memo(function Plaque({
  sprites,
  bid,
  taken,
  outcome,
  delay,
  scale,
}: {
  sprites: Sprites;
  bid: number;
  taken: number;
  outcome: "hit" | "miss" | null;
  delay: number;
  scale: number;
}) {
  const slip = useSharedValue(0);
  const shine = useSharedValue(0);
  useEffect(() => {
    slip.set(withSpring(outcome === "miss" ? 1 : 0, POP));
    shine.set(
      outcome === "hit" ? withSequence(withTiming(1, { duration: 160 }), withSpring(0, POP)) : 0,
    );
  }, [outcome, slip, shine]);
  const body = useAnimatedStyle(() => ({
    opacity: 1 - slip.value * 0.25,
    transform: [
      { translateY: slip.value * 4 },
      { rotate: `${slip.value * -9}deg` },
      { scale: scale * (1 + shine.value * 0.18) },
    ],
  }));
  const pad = SPRITE.plaquePad;
  const { width, height } = SPRITE.plaque;
  const pips = Math.max(bid, taken);
  return (
    <Animated.View
      entering={ZoomIn.springify(480).dampingRatio(0.55).delay(delay)}
      exiting={ZoomOut.duration(220)}
      style={styles.plaque}
    >
      <Animated.View style={[{ width, height, alignItems: "center" }, body]}>
        {outcome === "hit" && (
          <Animated.Image
            entering={ZoomIn.springify(560).dampingRatio(0.45)}
            source={{ uri: sprites.laurel.uri }}
            style={[
              styles.abs,
              { left: width / 2 - 48, top: height / 2 - 40, width: 96, height: 78 },
            ]}
          />
        )}
        <Image
          source={{ uri: sprites.plaque.uri }}
          style={[
            styles.abs,
            { left: -pad, top: -pad, width: width + pad * 2, height: height + pad * 2 },
          ]}
        />
        <Text style={[styles.numeral, { lineHeight: height, height }]} allowFontScaling={false}>
          {bid}
        </Text>
        <View style={[styles.pips, { top: height + 1 }]}>
          {Array.from({ length: pips }, (_, index) => {
            const kind = index >= bid ? "pipRed" : index < taken ? "pipGold" : "pipOff";
            return (
              <Animated.View
                key={`${index}:${kind}`}
                style={styles.pip}
                entering={kind === "pipOff" ? undefined : ZoomIn.springify(560).dampingRatio(0.36)}
              >
                <Sprited sprite={sprites[kind]} />
              </Animated.View>
            );
          })}
        </View>
        {outcome === "hit" && (
          <View style={[styles.abs, { left: width / 2, top: height / 2 }]}>
            {SPARKS.map((at) => (
              <Spark key={at.wait} at={at} sprite={sprites.spark} />
            ))}
          </View>
        )}
      </Animated.View>
    </Animated.View>
  );
});

export type SeatProps = {
  g: Geometry;
  sprites: Sprites;
  seat: number;
  avatar: AvatarId;
  roses: number;
  lives: number;
  bid: number | null;
  taken: number;
  active: boolean;
  shaded: boolean;
  won: boolean;
  outcome: "hit" | "miss" | null;
  out: boolean;
  plaqueDelay: number;
};

export const Seat = memo(function Seat({
  g,
  sprites,
  seat,
  avatar,
  roses,
  lives,
  bid,
  taken,
  active,
  shaded,
  won,
  outcome,
  out,
  plaqueDelay,
}: SeatProps) {
  const { u, frameW, frameH } = g;
  const self = seat === 0;
  const at = g.seats[seat];
  const lit = useSharedValue(0);
  const dark = useSharedValue(0);
  const gone = useSharedValue(out ? 1 : 0);
  const cheer = useSharedValue(0);
  const shake = useSharedValue(0);

  useEffect(() => {
    lit.set(withTiming(active || won ? 1 : 0, { duration: active || won ? 220 : 420 }));
    dark.set(withTiming(shaded && !won ? 1 : 0, { duration: 380 }));
  }, [active, shaded, won, lit, dark]);
  useEffect(() => {
    gone.set(withDelay(out ? 700 : 0, withTiming(out ? 1 : 0, { duration: 700 })));
  }, [out, gone]);
  useEffect(() => {
    if (won || outcome === "hit")
      cheer.set(withSequence(withTiming(1, { duration: 130 }), withSpring(0, POP)));
    if (outcome === "miss")
      shake.set(
        withSequence(
          withTiming(1, { duration: 60 }),
          withTiming(-1, { duration: 90 }),
          withTiming(0.7, { duration: 90 }),
          withTiming(-0.4, { duration: 90 }),
          withTiming(0, { duration: 120 }),
        ),
      );
  }, [won, outcome, cheer, shake]);

  const frame = useAnimatedStyle(() => ({
    transform: [
      { translateX: shake.value * 5 },
      { translateY: -cheer.value * 7 },
      { rotate: `${shake.value * 2.2}deg` },
      { scale: 1 + cheer.value * 0.09 + lit.value * 0.03 },
    ],
  }));
  const halo = useAnimatedStyle(() => ({ opacity: lit.value * 0.85 + cheer.value * 0.15 }));
  const veil = useAnimatedStyle(() => ({ opacity: dark.value * 0.36 }));
  const ghost = useAnimatedStyle(() => ({ opacity: gone.value }));
  const garland = useAnimatedStyle(() => ({
    opacity: interpolate(dark.value, [0, 1], [1, 0.62]),
  }));

  const pad = SPRITE.portraitPad;
  const glow = SPRITE.haloPad;
  const size = self ? 34 * u : 27 * u;
  const outcomeShown = bid === null ? null : outcome;
  const garlandRow = (
    <Animated.View style={[styles.roses, garland]}>
      {Array.from({ length: roses }, (_, index) => (
        <Rose key={index} sprites={sprites} index={index} size={size} wilted={index >= lives} />
      ))}
    </Animated.View>
  );
  const plaque = bid !== null && (
    <Plaque
      sprites={sprites}
      bid={bid}
      taken={taken}
      outcome={outcomeShown}
      delay={plaqueDelay}
      scale={self ? 1.12 : 1}
    />
  );

  if (self)
    return (
      <View style={styles.root} pointerEvents="none">
        <View style={[styles.anchor, { left: g.place.plaque.x, top: g.place.plaque.y }]}>
          {plaque}
        </View>
        <View style={[styles.anchor, { left: g.place.roses.x, top: g.place.roses.y }]}>
          {garlandRow}
        </View>
      </View>
    );

  return (
    <View style={[styles.root, { left: at.x, top: at.y }]} pointerEvents="none">
      <Animated.View style={frame}>
        <Animated.Image
          source={{ uri: sprites.halo.uri }}
          style={[
            styles.abs,
            {
              left: -frameW / 2 - glow,
              top: -frameH / 2 - glow,
              width: frameW + glow * 2,
              height: frameH + glow * 2,
            },
            halo,
          ]}
        />
        <View style={[styles.abs, { left: -frameW / 2 - pad, top: -frameH / 2 - pad }]}>
          <Sprited sprite={sprites.portraits[avatar]} />
          <Animated.View style={[styles.abs, ghost]}>
            <Sprited sprite={sprites.ghosts[avatar]} />
          </Animated.View>
          <Animated.View style={[styles.abs, veil]}>
            <Sprited sprite={sprites.shade} />
          </Animated.View>
        </View>
      </Animated.View>
      <View style={[styles.anchor, { top: frameH / 2 + 1 * u }]}>{garlandRow}</View>
      <View style={[styles.anchor, { top: frameH / 2 + 38 * u }]}>{plaque}</View>
    </View>
  );
});

const styles = StyleSheet.create({
  root: { position: "absolute", left: 0, top: 0, width: 0, height: 0 },
  abs: { position: "absolute", left: 0, top: 0 },
  anchor: {
    position: "absolute",
    left: 0,
    width: 0,
    height: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  roses: { flexDirection: "row", alignItems: "center", justifyContent: "center" },
  plaque: { alignItems: "center", justifyContent: "center" },
  numeral: {
    fontFamily: fonts.display,
    fontSize: 29,
    color: colors.goldLit,
    textAlign: "center",
    textShadowColor: "rgba(0,0,0,0.85)",
    textShadowOffset: { width: 0, height: 1.5 },
    textShadowRadius: 2,
    includeFontPadding: false,
  },
  pip: { marginHorizontal: -2 },
  pips: {
    position: "absolute",
    flexDirection: "row",
    justifyContent: "center",
    left: -40,
    right: -40,
  },
});
