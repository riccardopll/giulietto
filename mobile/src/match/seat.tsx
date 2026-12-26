import * as Haptics from "expo-haptics";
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
} from "react-native-reanimated";
import { colors, font, ink, smooth } from "../theme";
import { portrait } from "../ui/badge";
import { box } from "../ui/box";
import { NameTag } from "../ui/tag";
import { Outlined, RIM } from "../ui/text";
import { FlyingHeart, heartLands, LIFT } from "./comeback";
import { Drain } from "./drain";
import type { Fx } from "./fx";
import { nameTag, type SeatSpot } from "./layout";
import { popIn, popOut } from "./pop";
import { DECK_MS } from "./scene";
import { isCalm } from "../clock";
import { sprites } from "./sprites";

const WOBBLE = { duration: 460, dampingRatio: 0.38 };
const QUICK = { duration: 160 };
const POP_IN = { duration: 380, easing: Easing.out(Easing.back(2.4)) };
const FLIGHT = { duration: 560, dampingRatio: 0.74 };
const TILT = [-3, 4, -4, 3, -2, 3];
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
  dealt: boolean;
  bid: number | null;
  taken: number;
  turn: boolean;
  bidding: boolean;
  won: boolean;
  lost: number | null;
  revived: boolean;
  centre: { x: number; y: number };
  onHurt: (seat: number) => void;
};

export const MARKS = 46;
const SLIDE = { duration: 420, dampingRatio: 0.7 };

function Lives({
  lives,
  quiet,
  size,
  y,
}: {
  lives: number;
  quiet: boolean;
  size: number;
  y: number;
}) {
  const pop = useSharedValue(1);
  const was = useRef(lives);

  useEffect(() => {
    if (was.current === lives) return;
    was.current = lives;
    if (quiet && !lives) return;
    pop.set(withSequence(withTiming(1.5, { duration: 110 }), withSpring(1, WOBBLE)));
  }, [lives, quiet, pop]);

  const side = size * 1.2;
  const rim = size * 0.1;
  const type = { fontSize: size * 1.15 };
  const grow = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  return (
    <Animated.View
      style={[
        box.abs,
        styles.count,
        { left: size * -1.68, top: y - side / 2, width: size * 3.36, height: side },
        grow,
      ]}
    >
      {lives > 1 && (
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
      )}
      <Image
        source={{ uri: lives ? sprites.heart : sprites.socket }}
        style={{ width: side, height: side }}
      />
    </Animated.View>
  );
}

type Mark = "open" | "full" | "over";

export function MarkFace({
  state,
  width,
  color = colors.warn,
}: {
  state: Mark;
  width: number;
  color?: string;
}) {
  const k = width / 15;
  const open = state === "open";
  const face = open ? colors.lilac : state === "full" ? color : colors.warn;
  return (
    <>
      <View
        style={[styles.markShade, { inset: -0.8 * k, bottom: -2.2 * k, borderRadius: 4 * k }]}
      />
      <View
        style={[
          styles.mark,
          { inset: 1.2 * k, borderRadius: 2.8 * k, padding: 1.6 * k, backgroundColor: face },
        ]}
      >
        {open ? (
          <View style={[styles.markHole, { borderRadius: 1.4 * k }]} />
        ) : (
          <Image
            source={{ uri: state === "full" ? sprites.won : sprites.over }}
            style={{ width: 11 * k, height: 11 * k }}
          />
        )}
      </View>
    </>
  );
}

function Marker({
  state,
  width,
  height,
  x,
  y,
  color,
  order,
  from,
}: {
  state: Mark;
  width: number;
  height: number;
  x: number;
  y: number;
  color: string;
  order: number;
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
    pop.set(withSequence(withTiming(1.7, { duration: 110 }), withSpring(1, WOBBLE)));
  }, [state, pop]);

  const lean = state === "open" ? "0deg" : order % 2 ? "5deg" : "-5deg";
  const arrive = useAnimatedStyle(() => ({
    transform: [{ translateX: slide.value }, { scale: born.value }],
  }));
  const grow = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }, { rotate: lean }] }));
  return (
    <Animated.View
      exiting={popOut(160)}
      style={[box.abs, { left: x - width / 2, top: y - height / 2, width, height }]}
    >
      <Animated.View style={[styles.fill, arrive]}>
        <Animated.View style={[styles.fill, grow]}>
          <MarkFace state={state} width={width} color={color} />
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
  dealt,
  bid,
  taken,
  turn,
  bidding,
  won,
  lost,
  revived,
  centre,
  onHurt,
}: Props) {
  const me = spot.kind === "me";
  const badge = 56 * u;
  const heart = (me ? 30 : 19) * u;
  const half = badge / 2;
  const near = half + 3 * u;
  const level = me ? 0 : -near - heart / 2;
  const row = heart * 1.2;
  const digit = 0.88 * u;
  const tilt = [{ rotate: `${TILT[seat]}deg` }];
  const drop = 6 * u;
  const { type, width: tag } = nameTag(u);

  const [shown, setShown] = useState(lives);
  const [bidPop, setBidPop] = useState<number | null>(bidding ? bid : null);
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
      fx.shatter(homeX + (shown > 1 ? heart * 0.45 : 0), homeY + level, heart / 22);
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
  }, [lives, shown, lost, heart, level, homeX, homeY, seat, fx, onHurt, shake]);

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
    if (before !== null || bid === null) return;
    setBidPop(bid);
    tick.set(withSequence(withTiming(1, { duration: 110 }), withSpring(0, WOBBLE)));
  }, [bid, tick]);

  useEffect(() => {
    if (bidPop === null || bidding) return;
    const timer = setTimeout(() => setBidPop(null), BID_STAY_MS);
    return () => clearTimeout(timer);
  }, [bidPop, bidding]);

  const hurt = stamp && lost !== null && lost > 0 && !revived;
  const call = hurt ? null : bidPop;
  const veiled = call !== null || hurt;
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
          (1 + 0.08 * active.value) *
          (1 + 0.16 * bump.value) *
          (1 + 0.32 * punch.value) *
          (1 - 0.08 * fall.value),
      },
    ],
  }));

  const rattle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value * 7 }] }));

  const wait = useAnimatedStyle(() => ({
    opacity: 1 - 0.5 * fx.busy.value * (1 - glow.value),
  }));
  const away = offline && !out;
  const fade = useAnimatedStyle(() => ({
    opacity: (out ? 0.35 : away ? 0.45 : 1) * (1 - veil.value),
    transform: [{ scale: 1 - 0.3 * veil.value }],
  }));
  const wobble = useAnimatedStyle(() => ({
    transform: [{ rotate: `${tick.value * -16}deg` }, { scale: 1 + 0.2 * tick.value }],
  }));

  const marks: Mark[] =
    bid === null || out
      ? []
      : Array.from({ length: Math.max(bid, taken) }, (_, index) =>
          index >= bid ? "over" : index < taken ? "full" : "open",
        );
  const size = me ? { width: 17 * u, height: 24 * u } : { width: 12.5 * u, height: 17.5 * u };
  const step = me
    ? 20 * u
    : Math.min(14.5 * u, (75 * u - size.width) / Math.max(1, marks.length - 1));
  const span = marks.length ? size.width + (marks.length - 1) * step : 0;
  const shift = spot.kind === "side" ? Math.sign(spot.dx) * Math.max(0, span / 2 - 29 * u) : 0;
  const first = me ? MARKS * u : shift - (span - size.width) / 2;
  const markY = me ? 0 : level - row / 2 - size.height / 2 - u;
  const pondering = turn && bidding && bid === null;
  const wide = Math.max(70 * u, (span + 10 * u) / 0.76);
  const tall = row + (marks.length || pondering ? 20.5 * u : 0) + 29 * u;
  const slab = useAnimatedStyle(() => ({
    left: withSpring(shift - wide / 2, SLIDE),
    width: withSpring(wide, SLIDE),
    top: withSpring(level + row / 2 + 14 * u - tall, SLIDE),
    height: withSpring(tall, SLIDE),
  }));
  const dot = 9.6 * u;
  const flown = me && !early ? (bid ?? 0) : 0;
  const hearts = (revived || !out) && (!me || dealt) && (
    <Animated.View
      entering={me ? popIn(DECK_MS) : undefined}
      exiting={lives === 0 ? FadeOut.delay(520).duration(220) : popOut(160)}
      style={box.abs}
    >
      {!me && (
        <Animated.Image
          source={{ uri: sprites.shade }}
          resizeMode="stretch"
          style={[box.abs, slab]}
        />
      )}
      <Lives lives={filled} quiet={revived} size={heart} y={level} />
      {empty && !isCalm() && (
        <FlyingHeart
          seat={seat}
          size={heart}
          x={0}
          y={level}
          fromX={centre.x - homeX}
          fromY={centre.y - LIFT * u - homeY}
        />
      )}
    </Animated.View>
  );
  const markers = marks.map((state, index) => {
    const x = first + index * step;
    return (
      <Marker
        key={index}
        state={state}
        {...size}
        x={x}
        y={markY}
        color={color}
        order={index}
        from={index < flown ? first - x : 0}
      />
    );
  });

  if (me)
    return (
      <Animated.View style={[box.abs, { left: rail.x, top: rail.y }, rattle]} pointerEvents="none">
        {hearts}
        {markers}
      </Animated.View>
    );
  return (
    <>
      <Animated.View style={[box.abs, { left: spot.x, top: spot.y }, root]} pointerEvents="none">
        {hearts}
        {markers}
        {pondering && <Dots x={-1.5 * dot - 4} y={markY} color={color} size={dot} />}
        <Animated.View style={wait} needsOffscreenAlphaCompositing>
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
          {!turn && (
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
          {turn && (
            <Animated.View
              entering={popIn()}
              style={[box.abs, { left: -type * 3.25, top: half + drop - badge * 0.06 }]}
            >
              <Drain
                fx={fx}
                width={type * 6.5}
                height={type * 2.15}
                radius={type * 0.75}
                rim={3 * u}
                color={color}
                style={smooth}
              >
                <Outlined
                  size={type}
                  color={colors.white}
                  rim={1.7 * u}
                  drop={0}
                  style={styles.name}
                >
                  {name}
                </Outlined>
              </Drain>
            </Animated.View>
          )}
        </Animated.View>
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
  name: { textTransform: "none" },
  count: { flexDirection: "row", alignItems: "center", justifyContent: "center" },
  markShade: { position: "absolute", backgroundColor: ink, ...smooth },
  mark: { position: "absolute", alignItems: "center", justifyContent: "center", ...smooth },
  markHole: { flex: 1, alignSelf: "stretch", backgroundColor: colors.socket, ...smooth },
  countText: { fontFamily: font, color: colors.white },
  countRim: { position: "absolute", left: 0, top: 0, fontFamily: font, color: ink },
  dots: { flexDirection: "row", gap: 4 },
  dot: { padding: 2, backgroundColor: ink },
  stampText: { fontFamily: font },
  callText: { fontFamily: font, color: ink },
});
