import { memo, useEffect, useRef, useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  ZoomOut,
} from "react-native-reanimated";
import { colors, font, ink } from "../theme";
import { portrait } from "../ui/badge";
import type { Fx } from "./fx";
import type { SeatSpot } from "./layout";
import { popIn } from "./pop";
import { sprites } from "./sprites";

const WOBBLE = { duration: 460, dampingRatio: 0.38 };
const QUICK = { duration: 160 };
const POP_IN = { duration: 380, easing: Easing.out(Easing.back(2.4)) };
const FLIGHT = { duration: 560, dampingRatio: 0.74 };
const TILT = [-4, 5, -5, 4, -3, 4];

type Props = {
  seat: number;
  spot: SeatSpot;
  rail: { x: number; y: number };
  u: number;
  color: string;
  fx: Fx;
  name: string;
  avatar: string;
  bot: boolean;
  offline: boolean;
  forfeited: boolean;
  shift: number;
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

const HEARTS = 3;
const RIM = Array.from({ length: 16 }, (_, index) => ({
  x: Math.cos((index * Math.PI) / 8),
  y: Math.sin((index * Math.PI) / 8),
}));

function heartAt(index: number, slots: number, heart: number, y: number) {
  return { x: (index - (slots - 1) / 2) * heart * 1.08, y };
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

function Count({ lives, size, x, y }: { lives: number; size: number; x: number; y: number }) {
  const pop = useSharedValue(1);
  const was = useRef(lives);

  useEffect(() => {
    if (was.current === lives) return;
    was.current = lives;
    pop.set(withSequence(withTiming(1.45, { duration: 110 }), withSpring(1, WOBBLE)));
  }, [lives, pop]);

  const box = size * 1.2;
  const rim = size * 0.1;
  const type = { fontSize: size * 1.15 };
  const grow = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  return (
    <Animated.View
      style={[
        styles.abs,
        styles.count,
        { left: x - size * 1.68, top: y - box / 2, width: size * 3.36, height: box },
        grow,
      ]}
    >
      <View style={{ marginHorizontal: rim }}>
        <Text
          style={[styles.countRim, type, { transform: [{ translateY: rim + size * 0.08 }] }]}
          allowFontScaling={false}
        >
          {lives}
        </Text>
        {RIM.map((at, index) => (
          <Text
            key={index}
            style={[
              styles.countRim,
              type,
              { transform: [{ translateX: at.x * rim }, { translateY: at.y * rim }] },
            ]}
            allowFontScaling={false}
          >
            {lives}
          </Text>
        ))}
        <Text style={[styles.countText, type]} allowFontScaling={false}>
          {lives}
        </Text>
      </View>
      <Image source={{ uri: sprites.heart }} style={{ width: box, height: box }} />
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
  from,
}: {
  state: "open" | "full" | "over";
  size: number;
  x: number;
  y: number;
  color: string;
  order: number;
  zero: boolean;
  from: number;
}) {
  const pop = useSharedValue(1);
  const born = useSharedValue(0);
  const slide = useSharedValue(from);
  const was = useRef(state);

  useEffect(() => {
    born.set(withDelay(order * 70, withTiming(1, POP_IN)));
    slide.set(withDelay(order * 70, withSpring(0, FLIGHT)));
  }, [order, born, slide]);

  useEffect(() => {
    if (was.current === state) return;
    was.current = state;
    pop.set(withSequence(withTiming(1.9, { duration: 110 }), withSpring(1, WOBBLE)));
  }, [state, pop]);

  const arrive = useAnimatedStyle(() => ({
    transform: [{ translateX: slide.value }, { scale: born.value }],
  }));
  const grow = useAnimatedStyle(() => ({
    transform: [{ scale: pop.value }, { rotate: state === "over" ? "45deg" : "0deg" }],
  }));
  const over = state === "over";
  const rim = Math.max(2.5, size * 0.17);
  const round = over ? size * 0.22 : size / 2;
  return (
    <Animated.View
      exiting={ZoomOut.duration(160)}
      style={[styles.abs, { left: x - size / 2, top: y - size / 2, width: size, height: size }]}
    >
      <Animated.View style={[styles.fill, arrive]}>
        <Animated.View style={[styles.pip, { borderRadius: round, padding: rim }, grow]}>
          <View
            style={[
              styles.pipFill,
              {
                borderRadius: round - rim,
                backgroundColor: over ? colors.warn : state === "full" ? color : colors.socket,
              },
            ]}
          >
            {state === "open" && (
              <View style={[styles.hollow, { borderRadius: size / 2, borderColor: color }]} />
            )}
            {state === "full" && <View style={styles.glint} />}
            {zero && <View style={[styles.slash, { backgroundColor: color }]} />}
          </View>
        </Animated.View>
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

function Loss({ lost, u }: { lost: number; u: number }) {
  const rim = 3.4 * u;
  const size = { fontSize: 42 * u };
  return (
    <Animated.View
      entering={popIn()}
      exiting={ZoomOut.duration(160)}
      style={[styles.fill, styles.call]}
    >
      <View style={[styles.fill, styles.call, { transform: [{ translateY: rim + 2.5 * u }] }]}>
        <Text style={[styles.callText, size]} allowFontScaling={false}>
          -{lost}
        </Text>
      </View>
      {RIM.map((at, index) => (
        <View
          key={index}
          style={[
            styles.fill,
            styles.call,
            { transform: [{ translateX: at.x * rim }, { translateY: at.y * rim }] },
          ]}
        >
          <Text style={[styles.callText, size]} allowFontScaling={false}>
            -{lost}
          </Text>
        </View>
      ))}
      <Text style={[styles.lossText, size]} allowFontScaling={false}>
        -{lost}
      </Text>
    </Animated.View>
  );
}

export const Seat = memo(function Seat({
  seat,
  spot,
  rail,
  u,
  color,
  fx,
  name,
  avatar,
  bot,
  offline,
  forfeited,
  shift,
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
  const badge = (me ? 62 : 66) * u;
  const heart = (me ? 30 : 21) * u;
  const slots = Math.min(maxLives, HEARTS);
  const marks = bid === null ? 0 : Math.max(bid, taken, 1);
  const pip = (me ? 20 : 16) * u;
  const half = badge / 2;
  const near = half + 3 * u;
  const level = me ? 0 : -near - heart / 2;
  const ray = 52.6 * u;

  const [shown, setShown] = useState(lives);
  const [bidPop, setBidPop] = useState<number | null>(null);
  const [stamp, setStamp] = useState(false);
  const [early, setEarly] = useState(bid !== null);
  const dropping = useRef(false);
  const out = lives === 0 && shown === 0;
  const homeX = me ? rail.x : spot.x;
  const homeY = me ? rail.y : spot.y;
  const lastBid = useRef(bid);

  const active = useSharedValue(0);
  const punch = useSharedValue(0);
  const shake = useSharedValue(0);
  const fall = useSharedValue(0);
  const veil = useSharedValue(0);
  const tick = useSharedValue(0);
  const bump = fx.bump[seat];
  const glow = fx.turn[seat];
  const clock = fx.clock;

  const heartSpot = (index: number) => heartAt(index, slots, heart, level);
  const middle = heartAt(1, HEARTS, heart, level);
  if (lives > shown) setShown(lives);
  if (early && bid === null) setEarly(false);
  if (lost === null && stamp) setStamp(false);

  useEffect(() => {
    if (lives >= shown) {
      dropping.current = false;
      return;
    }
    const wait = dropping.current ? 430 : lost === null ? 0 : 1000;
    dropping.current = true;
    const timer = setTimeout(() => {
      const many = shown > HEARTS;
      const at = heartAt(many ? 1 : shown - 1, many ? HEARTS : slots, heart, level);
      fx.shatter(homeX + at.x + (many ? heart * 0.45 : 0), homeY + at.y, heart / 22);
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
  }, [lives, shown, lost, slots, heart, level, homeX, homeY, seat, fx, onHurt, shake]);

  useEffect(() => {
    active.set(withSpring(turn ? 1 : 0, { duration: 380, dampingRatio: 0.5 }));
  }, [turn, active]);

  useEffect(() => {
    if (!won) return;
    punch.set(withSequence(withTiming(1, { duration: 110 }), withSpring(0, WOBBLE)));
  }, [won, punch]);

  useEffect(() => {
    const before = lastBid.current;
    lastBid.current = bid;
    if (before !== null || bid === null || me) return;
    setBidPop(bid);
    tick.set(withSequence(withTiming(1, { duration: 110 }), withSpring(0, WOBBLE)));
  }, [bid, me, tick]);

  useEffect(() => {
    if (bidPop === null) return;
    const timer = setTimeout(() => setBidPop(null), 2900);
    return () => clearTimeout(timer);
  }, [bidPop]);

  const hurt = stamp && lost !== null && lost > 0;
  const veiled = bidPop !== null || hurt;
  useEffect(() => {
    veil.set(withDelay(veiled ? 0 : 120, withTiming(veiled ? 1 : 0, QUICK)));
  }, [veiled, veil]);

  useEffect(() => {
    if (lost === null) return;
    const timer = setTimeout(() => {
      setStamp(true);
      if (lost > 0)
        punch.set(withSequence(withTiming(1, { duration: 110 }), withSpring(0, WOBBLE)));
    }, 380);
    return () => clearTimeout(timer);
  }, [lost, punch]);

  useEffect(() => {
    fall.set(withSpring(out ? 1 : 0, { duration: 500, dampingRatio: 0.55 }));
  }, [out, fall]);

  const root = useAnimatedStyle(() => ({
    transform: [
      { translateX: shake.value * 7 },
      { translateY: -active.value * 3 + fall.value * 4 },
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

  const rattle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value * 7 }] }));

  const burst = useAnimatedStyle(() => {
    const size = glow.value;
    const live = size > 0.01;
    return {
      opacity: live ? 1 : 0,
      transform: [{ rotate: `${live ? clock.value * 0.8 : 0}rad` }, { scale: live ? size : 0.01 }],
    };
  });
  const away = offline && !out;
  const fade = useAnimatedStyle(() => ({
    opacity: (out ? 0.35 : away ? 0.45 : 1) * (1 - veil.value),
    transform: [{ scale: 1 - 0.3 * veil.value }],
  }));
  const wobble = useAnimatedStyle(() => ({
    transform: [{ rotate: `${tick.value * -16}deg` }, { scale: 1 + 0.2 * tick.value }],
  }));

  const pips: ("open" | "full" | "over")[] =
    bid === null || out
      ? []
      : Array.from({ length: marks }, (_, index) =>
          index < bid ? (index < taken ? "full" : "open") : index < taken ? "over" : "open",
        );
  const span = shown > HEARTS ? heart * 1.05 : ((slots - 1) * 0.54 + 0.6) * heart;
  const pipSpot = (index: number) => {
    if (me) return { x: span + 7 * u + pip / 2 + index * pip * 1.2, y: 0 };
    const row = Math.floor(index / 3);
    const column = index % 3;
    const inRow = Math.min(3, pips.length - row * 3);
    return {
      x: (column - (inRow - 1) / 2) * pip * 1.2,
      y: -near - heart - 3 * u - pip / 2 - row * pip * 1.2,
    };
  };
  const dots = { x: -pip * 1.3, y: pipSpot(0).y };
  const flown = me && !early ? Math.max(bid ?? 0, 1) : 0;
  const hearts = !out && (
    <Animated.View exiting={FadeOut.delay(520).duration(220)} style={styles.abs}>
      {shown > HEARTS ? (
        <Count lives={shown} size={heart} {...middle} />
      ) : (
        Array.from({ length: slots }, (_, index) => (
          <Heart key={index} alive={index < shown} size={heart} {...heartSpot(index)} />
        ))
      )}
    </Animated.View>
  );
  const markers = pips.map((state, index) => {
    const at = pipSpot(index);
    return (
      <Pip
        key={index}
        state={state}
        size={pip}
        color={color}
        order={index}
        zero={bid === 0 && index === 0 && state === "open"}
        from={index < flown ? spot.x - rail.x - at.x : 0}
        {...at}
      />
    );
  });

  return (
    <>
      {me && (
        <Animated.View
          style={[styles.abs, { left: rail.x, top: rail.y }, rattle]}
          pointerEvents="none"
        >
          {hearts}
          {markers}
        </Animated.View>
      )}
      <Animated.View style={[styles.abs, { left: spot.x, top: spot.y }, root]} pointerEvents="none">
        {!me && hearts}
        {!me && markers}
        {thinking && bid === null && <Dots {...dots} color={color} size={pip * 0.62} />}
        <Animated.Image
          source={{ uri: sprites.sunShade }}
          style={[
            styles.abs,
            { left: -ray, top: -ray + 5.3 * u, width: ray * 2, height: ray * 2 },
            burst,
          ]}
        />
        <Animated.Image
          source={{ uri: sprites.suns[color] }}
          style={[styles.abs, { left: -ray, top: -ray, width: ray * 2, height: ray * 2 }, burst]}
        />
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
            { left: -half, top: -half, width: badge, height: badge },
            { borderRadius: badge * 0.3, transform: [{ rotate: `${TILT[seat]}deg` }] },
          ]}
        >
          <View style={[styles.face, { borderRadius: badge * 0.3 - 4, backgroundColor: color }]}>
            <Animated.Image
              source={portrait(avatar, bot)}
              style={[styles.avatar, { borderRadius: badge * 0.2 }, fade]}
            />
            {bidPop !== null && (
              <Animated.View
                entering={popIn()}
                exiting={ZoomOut.duration(180)}
                style={[styles.fill, styles.call]}
              >
                <Animated.Text
                  style={[styles.callText, { fontSize: 46 * u }, wobble]}
                  allowFontScaling={false}
                >
                  {bidPop}
                </Animated.Text>
              </Animated.View>
            )}
            {hurt && <Loss lost={lost} u={u} />}
            {out && !hurt && (
              <Animated.Image
                entering={popIn()}
                source={{ uri: forfeited ? sprites.flag : sprites.cross }}
                style={styles.cross}
              />
            )}
          </View>
        </View>
        {away && (
          <Animated.Image
            entering={popIn()}
            exiting={ZoomOut.duration(140)}
            source={{ uri: sprites.offline }}
            style={[
              styles.abs,
              { left: half - 17 * u, top: -half - 11 * u, width: 30 * u, height: 30 * u },
            ]}
          />
        )}
        {!me && (
          <View
            style={[
              styles.abs,
              styles.plateBox,
              { left: -badge * 0.8 + shift, top: half - 9 * u, width: badge * 1.6 },
            ]}
          >
            <View style={[styles.plate, { backgroundColor: color }]}>
              <View style={styles.plateFill}>
                <Text
                  style={[styles.name, { fontSize: 12.5 * u, lineHeight: 14.5 * u }]}
                  numberOfLines={2}
                  adjustsFontSizeToFit
                  minimumFontScale={0.8}
                  allowFontScaling={false}
                >
                  {name}
                </Text>
              </View>
            </View>
          </View>
        )}
      </Animated.View>
    </>
  );
});

const styles = StyleSheet.create({
  abs: { position: "absolute" },
  fill: { position: "absolute", left: 0, top: 0, width: "100%", height: "100%" },
  badgeShadow: { backgroundColor: ink },
  badge: { padding: 4, backgroundColor: ink },
  face: { flex: 1, padding: 3 },
  avatar: { flex: 1, width: "100%" },
  cross: { position: "absolute", left: "8%", top: "8%", width: "84%", height: "84%" },
  plateBox: { alignItems: "center", transform: [{ rotate: "-3deg" }] },
  plate: { alignSelf: "center", padding: 2, borderRadius: 9 },
  plateFill: { paddingHorizontal: 8, paddingVertical: 1.5, borderRadius: 7, backgroundColor: ink },
  name: { fontFamily: font, color: colors.white, textAlign: "center" },
  pip: { flex: 1, backgroundColor: ink },
  pipFill: { flex: 1, alignItems: "center", justifyContent: "center" },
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
  count: { flexDirection: "row", alignItems: "center", justifyContent: "center" },
  countText: { fontFamily: font, color: colors.white },
  countRim: { position: "absolute", left: 0, top: 0, fontFamily: font, color: ink },
  dots: { flexDirection: "row", gap: 4 },
  dot: { borderWidth: 2, borderColor: ink },
  call: { alignItems: "center", justifyContent: "center" },
  callText: { fontFamily: font, color: ink },
  lossText: { fontFamily: font, color: colors.warn },
});
