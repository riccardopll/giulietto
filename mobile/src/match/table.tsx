import * as Haptics from "expo-haptics";
import { useEffect, useMemo, useState } from "react";
import { Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
  ZoomOut,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { tableOrder } from "../../../src/client/table-order";
import { findPlayer, ROUND_PAUSE_MS } from "../../../src/shared/game";
import { colors, font, ink, seatColors } from "../theme";
import { Backdrop, Sparks } from "./backdrop";
import { Card } from "./card";
import { Finale } from "./finale";
import { createFx, type Fx } from "./fx";
import {
  canBid,
  canPlay,
  cardSize,
  geometry,
  placeCards,
  type Geometry,
  type Touch,
} from "./layout";
import { Prediction } from "./prediction";
import type { Scene } from "./scene";
import { Seat } from "./seat";
import { popIn } from "./pop";
import { sprites } from "./sprites";
import { useStable } from "./stable";

const WOBBLE = { duration: 460, dampingRatio: 0.38 };
const IDLE: Touch = { pending: null, ace: false, held: null, out: false };

function Chunk({
  x,
  y,
  size,
  color,
  label,
  delay,
  onPress,
  children,
}: {
  x: number;
  y: number;
  size: number;
  color: string;
  label: string;
  delay: number;
  onPress: () => void;
  children: React.ReactNode;
}) {
  const pressed = useSharedValue(0);
  const face = useAnimatedStyle(() => ({ transform: [{ translateY: pressed.value * 6 }] }));
  return (
    <Animated.View
      entering={popIn(delay)}
      exiting={ZoomOut.duration(140)}
      style={[styles.abs, { left: x - size / 2, top: y - size / 2, width: size, height: size }]}
    >
      <View style={[styles.chunkShade, { borderRadius: size / 2 }]} />
      <Animated.View
        style={[styles.chunk, { borderRadius: size / 2, backgroundColor: color }, face]}
      >
        <Pressable
          style={styles.press}
          onPressIn={() => {
            pressed.set(withTiming(1, { duration: 50 }));
          }}
          onPressOut={() => {
            pressed.set(withSpring(0, { duration: 260, dampingRatio: 0.5 }));
          }}
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={label}
        >
          {children}
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
}

function Verdict({ g, lost }: { g: Geometry; lost: number }) {
  const size = 150 * g.u;
  return (
    <Animated.View
      entering={popIn(380)}
      exiting={ZoomOut.duration(200)}
      style={[
        styles.abs,
        styles.verdict,
        { left: g.cx - size / 2, top: g.cy - size / 2, width: size, height: size },
      ]}
      pointerEvents="none"
    >
      <Image source={{ uri: lost ? sprites.socket : sprites.spark }} style={styles.fill} />
      {lost > 0 && (
        <Text style={[styles.verdictText, { fontSize: 58 * g.u }]} allowFontScaling={false}>
          -{lost}
        </Text>
      )}
    </Animated.View>
  );
}

function Life({
  x,
  y,
  size,
  order,
  breakAt,
  fx,
}: {
  x: number;
  y: number;
  size: number;
  order: number;
  breakAt: number | null;
  fx: Fx;
}) {
  const [alive, setAlive] = useState(true);
  const pop = useSharedValue(1);

  useEffect(() => {
    if (breakAt === null) {
      pop.set(
        withDelay(
          1100 + order * 120,
          withSequence(withTiming(1.28, { duration: 120 }), withSpring(1, WOBBLE)),
        ),
      );
      return;
    }
    const timer = setTimeout(() => {
      fx.shatter(x, y, size / 24);
      setAlive(false);
      pop.set(withSequence(withTiming(1.5, { duration: 110 }), withSpring(1, WOBBLE)));
    }, breakAt);
    return () => clearTimeout(timer);
  }, [x, y, size, order, breakAt, fx, pop]);

  const grow = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  const box = size * 1.2;
  return (
    <Animated.View
      entering={popIn(300 + order * 70)}
      exiting={ZoomOut.duration(200)}
      style={[styles.abs, { left: x - box / 2, top: y - box / 2, width: box, height: box }]}
      pointerEvents="none"
    >
      <Animated.Image
        source={{ uri: alive ? sprites.heart : sprites.socket }}
        style={[styles.fill, grow]}
      />
    </Animated.View>
  );
}

function Lives({ g, fx, lives, lost }: { g: Geometry; fx: Fx; lives: number; lost: number }) {
  const total = lives + lost;
  const size = Math.min(66 * g.u, (g.width - 48 * g.u) / (total * 1.16));
  return (
    <>
      {Array.from({ length: total }, (_, index) => (
        <Life
          key={index}
          x={g.cx + (index - (total - 1) / 2) * size * 1.16}
          y={g.handTop + 84 * g.u}
          size={size}
          order={index}
          breakAt={index < lives ? null : 1000 + (total - 1 - index) * 430}
          fx={fx}
        />
      ))}
    </>
  );
}

export function Table({
  scene,
  onBid,
  onPlay,
  onAgain,
}: {
  scene: Scene;
  onBid: (bid: number) => void;
  onPlay: (card: number, mode?: "high" | "low") => void;
  onAgain: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { game, stage } = scene;
  const { top, bottom } = insets;
  const players = tableOrder(game).seats.length;
  const g = useMemo(
    () => geometry(width, height, top, bottom, players),
    [width, height, top, bottom, players],
  );
  const order = tableOrder(game);
  const seats = order.seats;
  const [fx] = useState(createFx);
  const round = `${game.matchId}:${game.round}`;
  const at = `${round}:${game.revision}`;
  const [raw, setRaw] = useState({ at, ...IDLE });
  const touch = raw.at === at ? raw : IDLE;
  const update = (patch: Partial<Touch>) =>
    setRaw((before) => ({ ...(before.at === at ? before : IDLE), ...patch, at }));

  const me = findPlayer(game, game.you);
  const playable = canPlay(scene) && !touch.pending && !touch.ace;
  const bidding = canBid(scene);
  const winnerSeat = seats.indexOf(game.lastWinner ?? "");
  const turnSeat = stage === "table" ? seats.indexOf(order.current ?? "") : -1;
  const size = cardSize(g, game.count);

  useEffect(() => {
    fx.turn.forEach((lamp, seat) => {
      lamp.set(withTiming(seat === turnSeat ? 1 : 0, { duration: 220 }));
    });
    if (turnSeat === 0) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, [turnSeat, fx]);

  useEffect(() => {
    if (stage === "won" && winnerSeat >= 0) {
      fx.crown(winnerSeat);
      fx.shake(1);
      if (winnerSeat === 0) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
    if (stage === "sweep" && winnerSeat >= 0) {
      const timer = setTimeout(() => fx.poke(winnerSeat), 380);
      return () => clearTimeout(timer);
    }
    if (stage === "result" && game.phase === "results") {
      fx.timer.set(1);
      fx.timer.set(withTiming(0, { duration: ROUND_PAUSE_MS, easing: Easing.linear }));
    } else fx.timer.set(0);
  }, [stage, round, game.revision, game.phase, winnerSeat, fx]);

  const play = (card: number | null) => {
    if (!playable) return;
    if (card === null || card === 31) {
      update({ ace: true, held: null, out: false });
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      return;
    }
    update({ pending: { card }, held: null, out: false });
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    onPlay(card);
  };
  const onTap = useStable(play);
  const onDrop = useStable(play);
  const onHold = useStable((card: number | null) => update({ held: card, out: false }));
  const onOut = useStable((out: boolean) => {
    update({ out });
    Haptics.selectionAsync();
  });
  const onHurt = useStable((seat: number) => {
    if (seat !== 0) return;
    fx.shake(0.8);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
  });
  const pick = (mode: "high" | "low") => {
    update({ ace: false, pending: { card: 31, mode } });
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    onPlay(31, mode);
  };

  const { shakeX, shakeY } = fx;
  const shake = useAnimatedStyle(() => ({
    transform: [{ translateX: shakeX.value }, { translateY: shakeY.value }],
  }));

  const tints = seats.map((_, seat) => seatColors[seat % seatColors.length]);
  const scored = stage === "result" || stage === "finale";
  const mine = scored ? game.results.find((entry) => entry.id === game.you) : undefined;
  const hope = Math.round(
    (me?.hand ?? []).reduce<number>(
      (sum, card) => sum + (card === null ? 0 : card >= 31 ? 1 : card > 22 ? 0.4 : 0),
      0,
    ),
  );
  const initial = game.legalBids.reduce(
    (best, option) => (Math.abs(option - hope) < Math.abs(best - hope) ? option : best),
    game.legalBids[0] ?? 0,
  );
  const champion = findPlayer(game, game.winner ?? "");

  return (
    <View style={styles.screen}>
      <Animated.View style={[styles.fill, shake]}>
        <Backdrop g={g} fx={fx} tints={tints} />
        {seats.map((id, seat) => {
          const player = findPlayer(game, id)!;
          const result = scored ? game.results.find((entry) => entry.id === id) : undefined;
          const turn = seat === turnSeat;
          return (
            <Seat
              key={id}
              seat={seat}
              spot={g.seats[seat]}
              u={g.u}
              color={tints[seat]}
              fx={fx}
              name={player.name}
              avatar={player.avatar}
              lives={player.lives}
              maxLives={game.startingLives}
              bid={stage === "deal" ? null : player.bid}
              taken={player.taken - (game.phase === "trick" && game.lastWinner === id ? 1 : 0)}
              turn={turn}
              thinking={turn && game.phase === "bidding" && seat !== 0}
              won={(stage === "won" || stage === "sweep") && game.lastWinner === id}
              lost={result ? result.lost : null}
              onHurt={onHurt}
            />
          );
        })}
        {placeCards(scene, g, touch).map((item, index) => (
          <Card
            key={`${round}:${item.key}`}
            card={item.card}
            width={size.width}
            height={size.height}
            pose={item.pose}
            spawn={item.spawn}
            seat={item.seat}
            color={tints[item.seat]}
            mode={item.mode}
            fx={fx}
            index={index}
            touch={
              item.mine && item.pose.kind !== "play"
                ? { enabled: playable, line: g.handTop - 24 * g.u, onTap, onDrop, onHold, onOut }
                : undefined
            }
          />
        ))}
        {mine && me && stage === "result" && (
          <Lives key={round} g={g} fx={fx} lives={me.lives} lost={mine.lost} />
        )}
        <Sparks fx={fx} />
      </Animated.View>
      {playable && (
        <View
          accessible
          accessibilityLabel="Your turn"
          pointerEvents="none"
          style={[
            styles.abs,
            { left: 0, top: g.buttonY - 20 * g.u, width: g.width, height: 40 * g.u },
          ]}
        />
      )}
      {mine && stage === "result" && <Verdict g={g} lost={mine.lost} />}
      {bidding && (
        <Prediction
          key={at}
          g={g}
          count={game.count}
          legal={game.legalBids}
          initial={initial}
          color={tints[0]}
          onConfirm={onBid}
        />
      )}
      {touch.ace && (
        <>
          <Pressable
            style={styles.fill}
            onPress={() => update({ ace: false })}
            accessibilityLabel="Cancel"
          />
          <Chunk
            x={g.cx - 58 * g.u}
            y={g.cy + 108 * g.u}
            size={86 * g.u}
            color={colors.white}
            label="Ace low"
            delay={60}
            onPress={() => pick("low")}
          >
            <Image source={{ uri: sprites.low }} style={styles.arrow} />
          </Chunk>
          <Chunk
            x={g.cx + 58 * g.u}
            y={g.cy + 108 * g.u}
            size={86 * g.u}
            color={colors.white}
            label="Ace high"
            delay={130}
            onPress={() => pick("high")}
          >
            <Image source={{ uri: sprites.high }} style={styles.arrow} />
          </Chunk>
        </>
      )}
      {stage === "finale" && champion && (
        <Finale
          g={g}
          fx={fx}
          name={champion.name}
          avatar={champion.avatar}
          color={tints[Math.max(0, seats.indexOf(champion.id))]}
          mine={champion.id === game.you}
          onAgain={onAgain}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.night },
  abs: { position: "absolute" },
  fill: { position: "absolute", left: 0, top: 0, right: 0, bottom: 0 },
  chunkShade: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 8,
    height: "100%",
    backgroundColor: ink,
  },
  chunk: { flex: 1, borderWidth: 5, borderColor: ink },
  press: { flex: 1, alignItems: "center", justifyContent: "center" },
  arrow: { width: "74%", height: "74%" },
  verdict: { alignItems: "center", justifyContent: "center" },
  verdictText: {
    fontFamily: font,
    color: colors.white,
    textShadowColor: ink,
    textShadowOffset: { width: 0, height: 4 },
    textShadowRadius: 0.01,
    marginTop: -10,
  },
});
