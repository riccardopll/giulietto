import * as Haptics from "expo-haptics";
import { memo, useEffect, useRef, useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  FadeOut,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { colors, fade, font, ink, smooth } from "../theme";
import { portrait } from "../ui/badge";
import { box } from "../ui/box";
import { NameTag } from "../ui/tag";
import { RIM } from "../ui/text";
import { FlyingHeart, heartLands, LIFT } from "./comeback";
import type { Fx } from "./fx";
import type { SeatSpot } from "./layout";
import { popIn, popOut } from "./pop";
import { isCalm } from "../clock";
import { sprites } from "./sprites";

const WOBBLE = { duration: 460, dampingRatio: 0.38 };
const QUICK = { duration: 160 };
const POP_IN = { duration: 380, easing: Easing.out(Easing.back(2.4)) };
const FLIGHT = { duration: 560, dampingRatio: 0.74 };
const TILT = [-3, 4, -4, 3, -2, 3];
const NAME = 11;
const BID_STAY_MS = 4000;

type Props = {
  seat: number;
  spot: SeatSpot;
  rail: { x: number; y: number };
  u: number;
  color: string;
  fx: Fx;
  name: string;
  bot: boolean;
  offline: boolean;
  forfeited: boolean;
  lives: number;
  maxLives: number;
  bid: number | null;
  taken: number;
  turn: boolean;
  bidding: boolean;
  countdown: number;
  thinking: boolean;
  won: boolean;
  lost: number | null;
  revived: boolean;
  centre: { x: number; y: number };
  onHurt: (seat: number) => void;
};

const HEARTS = 3;

function heartAt(index: number, slots: number, heart: number, y: number) {
  return { x: (index - (slots - 1) / 2) * heart * 1.08, y };
}

function Heart({
  alive,
  quiet,
  size,
  x,
  y,
}: {
  alive: boolean;
  quiet: boolean;
  size: number;
  x: number;
  y: number;
}) {
  const pop = useSharedValue(1);
  const full = useSharedValue(alive ? 1 : 0);
  const was = useRef(alive);

  useEffect(() => {
    if (was.current === alive) return;
    was.current = alive;
    if (quiet && !alive) {
      full.set(withTiming(0, QUICK));
      return;
    }
    pop.set(withSequence(withTiming(1.55, { duration: 110 }), withSpring(1, WOBBLE)));
    full.set(alive ? 1 : withDelay(110, withTiming(0, { duration: 1 })));
  }, [alive, quiet, pop, full]);

  const side = size * 1.2;
  const grow = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  const beat = useAnimatedStyle(() => ({ opacity: full.value }));
  return (
    <Animated.View
      style={[box.abs, { left: x - side / 2, top: y - side / 2, width: side, height: side }, grow]}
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

  const side = size * 1.2;
  const rim = size * 0.1;
  const type = { fontSize: size * 1.15 };
  const grow = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  return (
    <Animated.View
      style={[
        box.abs,
        styles.count,
        { left: x - size * 1.68, top: y - side / 2, width: size * 3.36, height: side },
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
      <Image source={{ uri: sprites.heart }} style={{ width: side, height: side }} />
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
      exiting={popOut(160)}
      style={[box.abs, { left: x - size / 2, top: y - size / 2, width: size, height: size }]}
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
              <View
                style={[
                  styles.hoop,
                  { borderRadius: size / 2, padding: size * 0.2, backgroundColor: color },
                ]}
              >
                <View style={[styles.hole, { borderRadius: size / 2 }]} />
              </View>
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
      exiting={popOut(120)}
      style={[box.abs, styles.dots, { left: x, top: y - size / 2 }]}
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
    if (isCalm()) return;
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
      style={[styles.dot, { width: size, height: size, borderRadius: size / 2 }, style]}
    >
      <View style={[box.grow, { borderRadius: size / 2, backgroundColor: color }]} />
    </Animated.View>
  );
}

function Stamp({ text, color, u }: { text: string; color: string; u: number }) {
  const rim = 3.4 * u;
  const size = { fontSize: 42 * u };
  return (
    <>
      <View style={[styles.fill, box.middle, { transform: [{ translateY: rim + 2.5 * u }] }]}>
        <Text style={[styles.callText, size]} allowFontScaling={false}>
          {text}
        </Text>
      </View>
      {RIM.map((at, index) => (
        <View
          key={index}
          style={[
            styles.fill,
            box.middle,
            { transform: [{ translateX: at.x * rim }, { translateY: at.y * rim }] },
          ]}
        >
          <Text style={[styles.callText, size]} allowFontScaling={false}>
            {text}
          </Text>
        </View>
      ))}
      <Text style={[styles.stampText, size, { color }]} allowFontScaling={false}>
        {text}
      </Text>
    </>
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
  bot,
  offline,
  forfeited,
  lives,
  maxLives,
  bid,
  taken,
  turn,
  bidding,
  countdown,
  thinking,
  won,
  lost,
  revived,
  centre,
  onHurt,
}: Props) {
  const me = spot.kind === "me";
  const badge = (me ? 62 : 56) * u;
  const heart = (me ? 30 : 19) * u;
  const slots = Math.min(maxLives, HEARTS);
  const marks = bid === null ? 0 : Math.max(bid, taken, 1);
  const pip = (me ? 20 : 16) * u;
  const half = badge / 2;
  const near = half + 3 * u;
  const level = me ? 0 : -near - heart / 2;
  const row = heart * 1.2;
  const step = pip * 1.15;
  const ray = (me ? 52.6 : 43.5) * u;
  const digit = (me ? 1 : 0.88) * u;
  const tilt = [{ rotate: `${TILT[seat]}deg` }];
  const drop = 6 * u;
  const type = Math.max(NAME, 12.5 * u);
  const tag = type * 5.44;

  const [shown, setShown] = useState(lives);
  const [bidPop, setBidPop] = useState<number | null>(bidding && !me ? bid : null);
  const [stamp, setStamp] = useState(false);
  const [early, setEarly] = useState(bid !== null);
  const dropping = useRef(false);
  const [back, setBack] = useState(false);
  const empty = revived && !back;
  const filled = empty ? 0 : shown;
  const out = empty ? lost === null : lives === 0 && shown === 0;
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
  if (lives > shown || (revived && lives !== shown)) setShown(lives);
  if (back && !revived) setBack(false);
  if (early && bid === null) setEarly(false);
  if (bidPop !== null && bid === null) setBidPop(null);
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
    if (!revived) return;
    const timer = setTimeout(() => {
      setBack(true);
      fx.poke(seat);
      if (me) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }, heartLands(seat));
    return () => clearTimeout(timer);
  }, [revived, seat, me, fx]);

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
    if (bidPop === null || bidding) return;
    const timer = setTimeout(() => setBidPop(null), BID_STAY_MS);
    return () => clearTimeout(timer);
  }, [bidPop, bidding]);

  const hurt = stamp && lost !== null && lost > 0 && !revived;
  const hurry = countdown > 0;
  const call = hurt || hurry ? null : bidPop;
  const veiled = call !== null || hurt || hurry;
  useEffect(() => {
    veil.set(withDelay(veiled ? 0 : 120, withTiming(veiled ? 1 : 0, QUICK)));
  }, [veiled, veil]);

  useEffect(() => {
    if (lost === null || revived) return;
    const timer = setTimeout(() => {
      setStamp(true);
      if (lost > 0)
        punch.set(withSequence(withTiming(1, { duration: 110 }), withSpring(0, WOBBLE)));
    }, 380);
    return () => clearTimeout(timer);
  }, [lost, revived, punch]);

  useEffect(() => {
    fall.set(withSpring(out ? 1 : 0, { duration: 500, dampingRatio: 0.55 }));
    fx.out[seat].set(out ? 1 : 0);
  }, [out, fall, fx, seat]);

  const root = useAnimatedStyle(() => ({
    transform: [
      { translateX: shake.value * 7 },
      { translateY: -active.value * 3 + fall.value * 4 },
      { rotate: `${shake.value * 5 + punch.value * -8}deg` },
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

  const spin = useDerivedValue(() => (glow.value > 0.01 ? clock.value * 0.8 : 0));
  const burst = useAnimatedStyle(() => ({
    opacity: glow.value > 0.01 ? 1 : 0,
    transform: [{ rotate: `${spin.value}rad` }, { scale: Math.max(0.01, glow.value) }],
  }));
  const away = offline && !out;
  const fade = useAnimatedStyle(() => ({
    opacity: (out ? 0.35 : away ? 0.45 : 1) * (1 - veil.value),
    transform: [{ scale: 1 - 0.3 * veil.value }],
  }));
  const rise = useSharedValue(0);
  const slab = useAnimatedStyle(() => {
    const tall = row + rise.value * step + 29 * u;
    return { top: level + row / 2 + 14 * u - tall, height: tall };
  });
  const wobble = useAnimatedStyle(() => ({
    transform: [{ rotate: `${tick.value * -16}deg` }, { scale: 1 + 0.2 * tick.value }],
  }));

  const pips: ("open" | "full" | "over")[] =
    bid === null || out
      ? []
      : Array.from({ length: marks }, (_, index) =>
          index < bid ? (index < taken ? "full" : "open") : index < taken ? "over" : "open",
        );
  const span = filled > HEARTS ? heart * 1.05 : ((slots - 1) * 0.54 + 0.6) * heart;
  const pipSpot = (index: number) => {
    if (me) return { x: span + 7 * u + pip / 2 + index * pip * 1.2, y: 0 };
    const line = Math.floor(index / 3);
    const column = index % 3;
    const inRow = Math.min(3, pips.length - line * 3);
    return {
      x: (column - (inRow - 1) / 2) * step,
      y: level - row / 2 - step / 2 - line * step,
    };
  };
  const dots = { x: -pip * 1.3, y: pipSpot(0).y };
  const lines = me ? 0 : Math.max(Math.ceil(pips.length / 3), thinking && bid === null ? 1 : 0);
  const flown = me && !early ? Math.max(bid ?? 0, 1) : 0;
  useEffect(() => {
    rise.set(withSpring(lines, { duration: 420, dampingRatio: 0.7 }));
  }, [lines, rise]);
  const hearts = (revived || !out) && (!me || bid !== null || revived) && (
    <Animated.View
      entering={me ? popIn() : undefined}
      exiting={lives === 0 ? FadeOut.delay(520).duration(220) : popOut(160)}
      style={box.abs}
    >
      {!me && (
        <Animated.Image
          source={{ uri: sprites.shade }}
          resizeMode="stretch"
          style={[box.abs, { left: -50 * u, width: 100 * u }, slab]}
        />
      )}
      {filled > HEARTS ? (
        <Count lives={filled} size={heart} {...middle} />
      ) : (
        Array.from({ length: slots }, (_, index) => (
          <Heart
            key={index}
            alive={index < filled}
            quiet={revived}
            size={heart}
            {...heartSpot(index)}
          />
        ))
      )}
      {empty && !isCalm() && (
        <FlyingHeart
          seat={seat}
          size={heart}
          {...heartSpot(0)}
          fromX={centre.x - homeX}
          fromY={centre.y - LIFT * u - homeY}
        />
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
          style={[box.abs, { left: rail.x, top: rail.y }, rattle]}
          pointerEvents="none"
        >
          {hearts}
          {markers}
        </Animated.View>
      )}
      <Animated.View style={[box.abs, { left: spot.x, top: spot.y }, root]} pointerEvents="none">
        <Animated.Image
          source={{ uri: sprites.sunShade }}
          style={[box.abs, { left: -ray, top: -ray * 0.9, width: ray * 2, height: ray * 2 }, burst]}
        />
        <Animated.Image
          source={{ uri: sprites.suns[color] }}
          style={[box.abs, { left: -ray, top: -ray, width: ray * 2, height: ray * 2 }, burst]}
        />
        {!me && hearts}
        {!me && markers}
        {thinking && bid === null && <Dots {...dots} color={color} size={pip * 0.62} />}
        <View
          style={[
            box.abs,
            styles.badgeShadow,
            { left: -half, top: drop - half, width: badge, height: badge },
            { borderRadius: badge * 0.3, transform: tilt },
          ]}
        />
        <View
          style={[
            box.abs,
            styles.badge,
            { left: -half, top: -half, width: badge, height: badge },
            { borderRadius: badge * 0.3, transform: tilt },
          ]}
        >
          <View
            style={[
              styles.face,
              { borderRadius: badge * 0.3 - 4, backgroundColor: out ? colors.ash : color },
            ]}
          >
            <Animated.Image source={portrait(bot)} style={[styles.avatar, fade]} />
            {call !== null && (
              <Animated.View
                entering={popIn()}
                exiting={popOut(180)}
                style={[styles.fill, box.middle]}
              >
                <Animated.Text
                  style={[styles.callText, { fontSize: 46 * digit }, wobble]}
                  allowFontScaling={false}
                >
                  {call}
                </Animated.Text>
              </Animated.View>
            )}
            {hurry && (
              <Animated.View key={countdown} entering={popIn()} style={[styles.fill, box.middle]}>
                <Stamp text={`${countdown}`} color={colors.warn} u={digit} />
              </Animated.View>
            )}
            {hurt && (
              <Animated.View
                entering={popIn()}
                exiting={popOut(160)}
                style={[styles.fill, box.middle]}
              >
                <Stamp text={`-${lost}`} color={colors.warn} u={digit} />
              </Animated.View>
            )}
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
            exiting={popOut()}
            source={{ uri: sprites.offline }}
            style={[
              box.abs,
              { left: half - 17 * u, top: -half - 11 * u, width: 30 * u, height: 30 * u },
            ]}
          />
        )}
        {!me && (
          <NameTag
            name={name}
            color={color}
            faded={out}
            size={type}
            avatar={badge}
            moving
            style={[box.abs, { left: -tag / 2, top: half + drop, width: tag }]}
          />
        )}
      </Animated.View>
    </>
  );
});

const styles = StyleSheet.create({
  fill: { position: "absolute", left: 0, top: 0, width: "100%", height: "100%" },
  badgeShadow: { backgroundColor: ink },
  badge: { padding: 4, backgroundColor: ink },
  face: { flex: 1, ...smooth },
  avatar: { flex: 1, margin: 3 },
  cross: { position: "absolute", left: "-4%", top: "-4%", width: "108%", height: "108%" },
  pip: { flex: 1, backgroundColor: ink },
  pipFill: { flex: 1, alignItems: "center", justifyContent: "center", ...smooth },
  hoop: { width: "100%", height: "100%", ...smooth },
  hole: { flex: 1, backgroundColor: colors.socket, ...smooth },
  glint: {
    position: "absolute",
    left: "18%",
    top: "14%",
    width: "30%",
    height: "30%",
    borderRadius: 99,
    backgroundColor: fade(colors.white, 0.8),
  },
  slash: { position: "absolute", width: "130%", height: 3, transform: [{ rotate: "-45deg" }] },
  count: { flexDirection: "row", alignItems: "center", justifyContent: "center" },
  countText: { fontFamily: font, color: colors.white },
  countRim: { position: "absolute", left: 0, top: 0, fontFamily: font, color: ink },
  dots: { flexDirection: "row", gap: 4 },
  dot: { padding: 2, backgroundColor: ink },
  stampText: { fontFamily: font },
  callText: { fontFamily: font, color: ink },
});
