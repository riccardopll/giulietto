import * as Haptics from "expo-haptics";
import { useEffect, useMemo, useState } from "react";
import { Image, Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  ZoomOut,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { tableOrder } from "../../../src/client/table-order";
import { findPlayer, ROUND_PAUSE_MS } from "../../../src/shared/game";
import { colors, ink, seatColors } from "../theme";
import { Backdrop, Sparks } from "./backdrop";
import { Card } from "./card";
import { Finale } from "./finale";
import { createFx } from "./fx";
import { canBid, canPlay, cardSize, geometry, placeCards, type Touch } from "./layout";
import { Prediction } from "./prediction";
import type { Scene } from "./scene";
import { Seat } from "./seat";
import { popIn } from "./pop";
import { sprites } from "./sprites";
import { useStable } from "./stable";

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
  const tints = useMemo(
    () => Array.from({ length: players }, (_, seat) => seatColors[seat % seatColors.length]),
    [players],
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
  const [choice, setChoice] = useState<{ round: string; card: number } | null>(null);
  const picked = choice && choice.round === round ? choice.card : null;
  const bidding = canBid(scene);
  const winnerSeat = seats.indexOf(game.lastWinner ?? "");
  const turnSeat = stage === "table" ? seats.indexOf(order.current ?? "") : -1;
  const size = cardSize(g);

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
    setChoice(null);
    if (card === null || card === 31) {
      update({ ace: true, held: null, out: false });
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      return;
    }
    update({ pending: { card }, held: null, out: false });
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    onPlay(card);
  };
  const onTap = useStable((card: number | null) => {
    if (card === null) {
      play(card);
      return;
    }
    Haptics.selectionAsync();
    setChoice(picked === card ? null : { round, card });
  });
  const onDrop = useStable(play);
  const onHold = useStable((card: number | null) => update({ held: card, out: false }));
  const onOut = useStable((out: boolean) => {
    update({ out });
    if (playable) Haptics.selectionAsync();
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

  const scored = stage === "result" || stage === "finale";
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
              rail={g.rail}
              u={g.u}
              color={tints[seat]}
              fx={fx}
              name={player.name}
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
        {placeCards(scene, g, touch, picked).map((item) => {
          const hand = item.mine && item.pose.kind !== "play";
          return (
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
              hand={hand}
              peek={!item.mine && item.pose.kind === "hand"}
              ready={hand && playable}
              line={g.floor - 226 * g.u}
              onTap={onTap}
              onDrop={onDrop}
              onHold={onHold}
              onOut={onOut}
            />
          );
        })}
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
});
