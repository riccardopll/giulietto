import { useEffect, useRef, useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  ZoomOut,
} from "react-native-reanimated";
import type { AvatarId } from "../../../src/shared/avatars";
import { avatarImages } from "../assets";
import { colors, font, ink } from "../theme";
import type { Fx } from "./fx";
import type { SeatSpot } from "./layout";
import { popIn } from "./pop";
import { sprites } from "./sprites";

const WOBBLE = { duration: 460, dampingRatio: 0.38 };
const TILT = [-4, 5, -5, 4, -3, 4];

type Props = {
  seat: number;
  spot: SeatSpot;
  u: number;
  color: string;
  fx: Fx;
  name: string;
  avatar: AvatarId;
  lives: number;
  maxLives: number;
  bid: number | null;
  taken: number;
  turn: boolean;
  thinking: boolean;
  won: boolean;
  lost: number | null;
  onHurt: (seat: number) => void;
};

function heartAt(index: number, side: boolean, lives: number, heart: number, half: number) {
  return side
    ? { x: (index - (lives - 1) / 2) * heart * 1.08, y: -half - heart * 0.62 }
    : { x: -half - heart * 0.72 - index * heart * 1.08, y: 0 };
}

function Heart({ alive, size, x, y }: { alive: boolean; size: number; x: number; y: number }) {
  const pop = useSharedValue(1);
  const full = useSharedValue(alive ? 1 : 0);
  const was = useRef(alive);

  useEffect(() => {
    if (was.current === alive) return;
    was.current = alive;
    pop.set(withSequence(withTiming(1.55, { duration: 110 }), withSpring(1, WOBBLE)));
    full.set(alive ? 1 : withDelay(110, withTiming(0, { duration: 1 })));
  }, [alive, pop, full]);

  const box = size * 1.2;
  const grow = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  const beat = useAnimatedStyle(() => ({ opacity: full.value }));
  return (
    <Animated.View
      style={[styles.abs, { left: x - box / 2, top: y - box / 2, width: box, height: box }, grow]}
    >
      <Image source={{ uri: sprites.socket }} style={styles.fill} />
      <Animated.Image source={{ uri: sprites.heart }} style={[styles.fill, beat]} />
    </Animated.View>
  );
}

function Pip({
  state,
  size,
  x,
  y,
  color,
  order,
  zero,
}: {
  state: "open" | "full" | "over";
  size: number;
  x: number;
  y: number;
  color: string;
  order: number;
  zero: boolean;
}) {
  const pop = useSharedValue(1);
  const was = useRef(state);

  useEffect(() => {
    if (was.current === state) return;
    was.current = state;
    pop.set(withSequence(withTiming(1.9, { duration: 110 }), withSpring(1, WOBBLE)));
  }, [state, pop]);

  const grow = useAnimatedStyle(() => ({
    transform: [{ scale: pop.value }, { rotate: state === "over" ? "45deg" : "0deg" }],
  }));
  const over = state === "over";
  const rim = Math.max(2.5, size * 0.17);
  return (
    <Animated.View
      entering={popIn(order * 70)}
      exiting={ZoomOut.duration(160)}
      style={[styles.abs, { left: x - size / 2, top: y - size / 2, width: size, height: size }]}
    >
      <Animated.View
        style={[
          styles.pip,
          {
            borderRadius: over ? size * 0.22 : size / 2,
            borderWidth: rim,
            backgroundColor: over ? colors.warn : state === "full" ? color : colors.socket,
          },
          grow,
        ]}
      >
        {state === "open" && (
          <View style={[styles.hollow, { borderRadius: size / 2, borderColor: color }]} />
        )}
        {state === "full" && <View style={styles.glint} />}
        {zero && <View style={[styles.slash, { backgroundColor: color }]} />}
      </Animated.View>
    </Animated.View>
  );
}

function Dots({ x, y, color, size }: { x: number; y: number; color: string; size: number }) {
  return (
    <Animated.View
      entering={popIn()}
      exiting={ZoomOut.duration(120)}
      style={[styles.abs, styles.dots, { left: x, top: y - size / 2 }]}
    >
      {[0, 1, 2].map((index) => (
        <Dot key={index} index={index} color={color} size={size} />
      ))}
    </Animated.View>
  );
}

function Dot({ index, color, size }: { index: number; color: string; size: number }) {
  const hop = useSharedValue(0);
  useEffect(() => {
    hop.set(
      withDelay(
        index * 140,
        withRepeat(
          withSequence(
            withTiming(1, { duration: 240, easing: Easing.out(Easing.quad) }),
            withTiming(0, { duration: 240, easing: Easing.in(Easing.quad) }),
            withDelay(300, withTiming(0, { duration: 1 })),
          ),
          -1,
        ),
      ),
    );
  }, [index, hop]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: -hop.value * size * 0.8 }] }));
  return (
    <Animated.View
      style={[
        styles.dot,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: color },
        style,
      ]}
    />
  );
}

export function Seat({
  seat,
  spot,
  u,
  color,
  fx,
  name,
  avatar,
  lives,
  maxLives,
  bid,
  taken,
  turn,
  thinking,
  won,
  lost,
  onHurt,
}: Props) {
  const me = spot.kind === "me";
  const side = spot.kind === "side";
  const badge = (me ? 62 : 66) * u;
  const heart = (me ? 30 : side ? Math.min(21, 68 / maxLives) : 23) * u;
  const pip = (me ? 21 : 16) * u;
  const half = badge / 2;

  const [shown, setShown] = useState(lives);
  const [bidPop, setBidPop] = useState<number | null>(null);
  const [stamp, setStamp] = useState(false);
  const dropping = useRef(false);
  const lastBid = useRef(bid);

  const active = useSharedValue(0);
  const bob = useSharedValue(0);
  const punch = useSharedValue(0);
  const shake = useSharedValue(0);
  const fall = useSharedValue(0);
  const bump = fx.bump[seat];

  const heartSpot = (index: number) => heartAt(index, side, maxLives, heart, half);
  if (lives > shown) setShown(lives);
  if (lost === null && stamp) setStamp(false);

  useEffect(() => {
    if (lives >= shown) {
      dropping.current = false;
      return;
    }
    const wait = dropping.current ? 430 : lost === null ? 0 : 1000;
    dropping.current = true;
    const timer = setTimeout(() => {
      const at = heartAt(shown - 1, side, maxLives, heart, half);
      fx.shatter(spot.x + at.x, spot.y + at.y, heart / 22);
      shake.set(
        withSequence(
          withTiming(1, { duration: 40 }),
          withTiming(-1, { duration: 70 }),
          withTiming(0.7, { duration: 60 }),
          withTiming(-0.4, { duration: 50 }),
          withTiming(0, { duration: 40 }),
        ),
      );
      onHurt(seat);
      setShown(shown - 1);
    }, wait);
    return () => clearTimeout(timer);
  }, [lives, shown, lost, side, maxLives, heart, half, spot.x, spot.y, seat, fx, onHurt, shake]);

  useEffect(() => {
    active.set(withSpring(turn ? 1 : 0, { duration: 380, dampingRatio: 0.5 }));
  }, [turn, active]);

  useEffect(() => {
    bob.set(
      withRepeat(withTiming(1, { duration: 520, easing: Easing.inOut(Easing.sin) }), -1, true),
    );
  }, [bob]);

  useEffect(() => {
    if (!won) return;
    punch.set(withSequence(withTiming(1, { duration: 110 }), withSpring(0, WOBBLE)));
  }, [won, punch]);

  useEffect(() => {
    const before = lastBid.current;
    lastBid.current = bid;
    if (before !== null || bid === null || me) return;
    setBidPop(bid);
    const timer = setTimeout(() => setBidPop(null), 900);
    return () => clearTimeout(timer);
  }, [bid, me]);

  useEffect(() => {
    if (lost === null) return;
    const timer = setTimeout(() => {
      setStamp(true);
      if (lost === 0) {
        fx.land(seat, spot.x, spot.y);
        punch.set(withSequence(withTiming(1, { duration: 110 }), withSpring(0, WOBBLE)));
      }
    }, 380);
    return () => clearTimeout(timer);
  }, [lost, seat, spot.x, spot.y, fx, punch]);

  const out = lives === 0 && shown === 0;
  useEffect(() => {
    fall.set(withSpring(out ? 1 : 0, { duration: 500, dampingRatio: 0.55 }));
  }, [out, fall]);

  const root = useAnimatedStyle(() => ({
    transform: [
      { translateX: shake.value * 7 },
      { translateY: -active.value * (3 + bob.value * 6) + fall.value * 4 },
      { rotate: `${shake.value * 5 + punch.value * -8 + fall.value * 9}deg` },
      {
        scale:
          (1 + 0.14 * active.value) *
          (1 + 0.16 * bump.value) *
          (1 + 0.32 * punch.value) *
          (1 - 0.08 * fall.value),
      },
    ],
  }));

  const pips: ("open" | "full" | "over")[] =
    bid === null
      ? []
      : Array.from({ length: Math.max(bid, taken, 1) }, (_, index) =>
          index < bid ? (index < taken ? "full" : "open") : index < taken ? "over" : "open",
        );
  const pipSpot = (index: number) => {
    if (!side) return { x: half + pip * 0.95 + index * pip * 1.2, y: 0 };
    const row = Math.floor(index / 3);
    const inRow = Math.min(3, pips.length - row * 3);
    return {
      x: ((index % 3) - (inRow - 1) / 2) * pip * 1.2,
      y: half + pip * 1.5 + row * pip * 1.2,
    };
  };
  const dots = side ? { x: -pip * 1.3, y: half + pip * 1.5 } : { x: half + pip * 0.5, y: 0 };

  return (
    <Animated.View style={[styles.abs, { left: spot.x, top: spot.y }, root]} pointerEvents="none">
      <View
        style={[
          styles.abs,
          styles.badgeShadow,
          { left: -half, top: -half + 6 * u, width: badge, height: badge },
          { borderRadius: badge * 0.3, transform: [{ rotate: `${TILT[seat]}deg` }] },
        ]}
      />
      <View
        style={[
          styles.abs,
          styles.badge,
          { left: -half, top: -half, width: badge, height: badge, backgroundColor: color },
          { borderRadius: badge * 0.3, transform: [{ rotate: `${TILT[seat]}deg` }] },
        ]}
      >
        <Image
          source={avatarImages[avatar]}
          style={[styles.avatar, { borderRadius: badge * 0.2, opacity: out ? 0.35 : 1 }]}
        />
        {out && (
          <Animated.Image entering={popIn()} source={{ uri: sprites.cross }} style={styles.cross} />
        )}
      </View>
      {!me && (
        <View
          style={[
            styles.abs,
            styles.plateBox,
            { left: -badge * 0.75, top: half - 9 * u, width: badge * 1.5 },
          ]}
        >
          <View style={[styles.plate, { borderColor: color }]}>
            <Text
              style={[styles.name, { fontSize: 12.5 * u }]}
              numberOfLines={1}
              allowFontScaling={false}
            >
              {name}
            </Text>
          </View>
        </View>
      )}
      {Array.from({ length: maxLives }, (_, index) => (
        <Heart key={index} alive={index < shown} size={heart} {...heartSpot(index)} />
      ))}
      {pips.map((state, index) => (
        <Pip
          key={index}
          state={state}
          size={pip}
          color={color}
          order={index}
          zero={bid === 0 && index === 0 && state === "open"}
          {...pipSpot(index)}
        />
      ))}
      {thinking && bid === null && <Dots {...dots} color={color} size={pip * 0.62} />}
      {bidPop !== null && (
        <Animated.View
          entering={popIn()}
          exiting={ZoomOut.duration(180)}
          style={[
            styles.abs,
            styles.token,
            {
              left: -spot.dx * 74 * u - 29 * u,
              top: -spot.dy * 74 * u - 29 * u,
              width: 58 * u,
              height: 58 * u,
              borderRadius: 29 * u,
              backgroundColor: color,
            },
          ]}
        >
          <Text style={[styles.tokenText, { fontSize: 38 * u }]} allowFontScaling={false}>
            {bidPop}
          </Text>
        </Animated.View>
      )}
      {stamp && lost === 0 && (
        <Animated.Image
          entering={popIn()}
          exiting={ZoomOut.duration(160)}
          source={{ uri: sprites.spark }}
          style={[
            styles.abs,
            { left: half - 22 * u, top: -half - 26 * u, width: 50 * u, height: 50 * u },
          ]}
        />
      )}
      {stamp && lost !== null && lost > 0 && (
        <Animated.View
          entering={popIn()}
          exiting={ZoomOut.duration(160)}
          style={[
            styles.abs,
            styles.token,
            styles.minus,
            {
              left: half - 20 * u,
              top: -half - 22 * u,
              width: 44 * u,
              height: 44 * u,
              borderRadius: 22 * u,
            },
          ]}
        >
          <Text style={[styles.minusText, { fontSize: 24 * u }]} allowFontScaling={false}>
            -{lost}
          </Text>
        </Animated.View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  abs: { position: "absolute" },
  fill: { position: "absolute", left: 0, top: 0, width: "100%", height: "100%" },
  badgeShadow: { backgroundColor: ink },
  badge: { borderWidth: 4, borderColor: ink, padding: 3 },
  avatar: { flex: 1, width: "100%" },
  cross: { position: "absolute", left: "8%", top: "8%", width: "84%", height: "84%" },
  plateBox: { alignItems: "center", transform: [{ rotate: "-3deg" }] },
  plate: {
    alignSelf: "center",
    paddingHorizontal: 8,
    paddingVertical: 1.5,
    borderRadius: 9,
    borderWidth: 2,
    backgroundColor: ink,
  },
  name: { fontFamily: font, color: colors.white },
  pip: { flex: 1, borderColor: ink, alignItems: "center", justifyContent: "center" },
  hollow: { width: "100%", height: "100%", borderWidth: 2.5 },
  glint: {
    position: "absolute",
    left: "18%",
    top: "14%",
    width: "30%",
    height: "30%",
    borderRadius: 99,
    backgroundColor: "rgba(255,255,255,0.8)",
  },
  slash: { position: "absolute", width: "130%", height: 3, transform: [{ rotate: "-45deg" }] },
  dots: { flexDirection: "row", gap: 4 },
  dot: { borderWidth: 2, borderColor: ink },
  token: {
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 4,
    borderColor: ink,
    shadowColor: ink,
    shadowOpacity: 1,
    shadowRadius: 0,
    shadowOffset: { width: 0, height: 5 },
  },
  tokenText: { fontFamily: font, color: ink },
  minus: { backgroundColor: colors.warn },
  minusText: { fontFamily: font, color: colors.white },
});
