import * as Haptics from "expo-haptics";
import { useEffect, useMemo, useState } from "react";
import { Image, Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { standings } from "../../../src/client/standings";
import { tableOrder } from "../../../src/client/table-order";
import { findPlayer, SEATS } from "../../../src/shared/game";
import { t } from "../strings";
import { afterPaint } from "../ui/motion";
import { chairColors, colors, ink } from "../theme";
import { Panel } from "../ui/panel";
import { Txt } from "../ui/text";
import { Backdrop, Sparks } from "./backdrop";
import { Card } from "./card";
import { Coach } from "./coach";
import { Finale, type Standing } from "./finale";
import { createFx } from "./fx";
import { Hud } from "./hud";
import { canBid, canPlay, cardSize, geometry, placeCards, type Touch } from "./layout";
import type { Lesson } from "./lesson";
import { Prediction } from "./prediction";
import { CARDS_MS, DECK_MS, FIRST_DECK_MS, type Scene } from "./scene";
import { Seat } from "./seat";
import { popIn, popOut } from "./pop";
import { sprites } from "./sprites";
import { useStable } from "./stable";
import { remaining, secondsUntil } from "./timer";

const IDLE: Touch = { pending: null, ace: false, held: null, out: false };
const URGENT_MS = 6000;
const COUNT_MS = 5000;
type Outcome = void | Promise<boolean>;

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
      exiting={popOut()}
      style={[styles.abs, { left: x - size / 2, top: y - size / 2, width: size, height: size }]}
    >
      <View style={[styles.chunkShade, { borderRadius: size / 2 }]} />
      <Animated.View style={[styles.chunk, { borderRadius: size / 2 }, face]}>
        <Pressable
          style={[styles.press, { borderRadius: size / 2 - 5, backgroundColor: color }]}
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

function chairsOf(game: Scene["game"], seats: string[]) {
  const places = seats.map((id) => findPlayer(game, id)!.seat);
  return places.map((seat) => (seat - places[0] + SEATS) % SEATS).join("");
}

export function Table({
  scene,
  connection = "",
  rematch = t.results.rematch,
  invite,
  coach,
  onBid,
  onPlay,
  onLeave,
  onHome,
  onRematch,
  onReady,
}: {
  scene: Scene;
  connection?: string;
  rematch?: string;
  invite?: { by: string; until: number };
  coach?: { lesson: Lesson | null; onNext: () => void };
  onBid: (bid: number) => Outcome;
  onPlay: (card: number, mode?: "high" | "low") => Outcome;
  onLeave: () => void;
  onHome: () => void;
  onRematch?: () => void;
  onReady: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { game, stage } = scene;
  const { top, bottom } = insets;
  const players = tableOrder(game).seats.length;
  const me = findPlayer(game, game.you);
  const watcher = !me;
  const g = useMemo(
    () => geometry(width, height, top, bottom, players, watcher),
    [width, height, top, bottom, players, watcher],
  );
  const lesson =
    scene.live && (stage === "table" || stage === "result") ? (coach?.lesson ?? null) : null;
  const order = tableOrder(game);
  const seats = order.seats;
  const chairs = chairsOf(game, seats);
  const tints = chairColors(chairs);
  const [fx] = useState(createFx);
  const [furnished, setFurnished] = useState(false);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const cancel = afterPaint(() => {
      onReady();
      timer = setTimeout(() => setFurnished(true), CARDS_MS);
    });
    return () => {
      cancel();
      clearTimeout(timer);
    };
  }, [onReady]);
  const round = `${game.matchId}:${game.round}`;
  const [opening] = useState(round);
  const early = round === opening ? DECK_MS - FIRST_DECK_MS : 0;
  const at = `${round}:${game.revision}`;
  const [raw, setRaw] = useState({ at, ...IDLE });
  const touch = raw.at === at ? raw : IDLE;
  const update = (patch: Partial<Touch>) =>
    setRaw((before) => ({ ...(before.at === at ? before : IDLE), ...patch, at }));

  const settle = (outcome: Outcome) => {
    void Promise.resolve(outcome).then((sent) => {
      if (sent === false) setRaw({ at: "", ...IDLE });
    });
  };
  const forced =
    canPlay(scene) && !touch.pending && me?.hand.length === 1 && game.canChooseAce === true;
  const choosing = touch.ace || forced;
  const playable = canPlay(scene) && !touch.pending && !choosing;
  const mine = watcher ? -1 : 0;
  const [choice, setChoice] = useState<{ round: string; card: number; played: boolean } | null>(
    null,
  );
  const [alarm, setAlarm] = useState({ at: "", left: 0 });
  const played = (card: number) => game.trick.some((move) => move.card === card);
  const picked =
    choice && choice.round === round && choice.played === played(choice.card)
      ? choice.card
      : (lesson?.card ?? null);
  const bidding = canBid(scene);
  const winnerSeat = seats.indexOf(game.lastWinner ?? "");
  const turnSeat = stage === "table" ? seats.indexOf(order.current ?? "") : -1;
  const size = cardSize(g);
  const timed = scene.live && (stage === "table" || stage === "result");
  const arrived = scene.at;

  useEffect(() => {
    fx.turn.forEach((lamp, seat) => {
      lamp.set(withTiming(seat === turnSeat ? 1 : 0, { duration: 220 }));
    });
    if (turnSeat === mine) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, [turnSeat, mine, fx]);

  useEffect(() => {
    const { left, total, end } = timed ? remaining(game, arrived) : { left: 0, total: 0, end: 0 };
    fx.urgent.set(0);
    if (!left) {
      fx.timer.set(withTiming(0, { duration: 160 }));
      return;
    }
    const turn = game.phase !== "results";
    fx.timerSeat.set(turn ? turnSeat : -1);
    fx.timer.set(left / total);
    fx.timer.set(withTiming(0, { duration: left, easing: Easing.linear }));
    if (!turn) return;
    let ticker: ReturnType<typeof setInterval> | undefined;
    const warn = setTimeout(() => fx.urgent.set(1), Math.max(0, left - URGENT_MS));
    const count = setTimeout(
      () => {
        if (turnSeat === mine) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        const tick = () => {
          const left = secondsUntil(end);
          setAlarm((before) => (before.at === at && before.left === left ? before : { at, left }));
        };
        tick();
        ticker = setInterval(tick, 250);
      },
      Math.max(0, left - COUNT_MS),
    );
    return () => {
      clearTimeout(warn);
      clearTimeout(count);
      clearInterval(ticker);
    };
  }, [timed, game, arrived, at, turnSeat, mine, fx]);

  useEffect(() => {
    if (stage === "won" && winnerSeat >= 0) {
      fx.crown(winnerSeat);
      fx.shake(1);
      if (winnerSeat === mine) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
    if (stage === "sweep" && winnerSeat >= 0) {
      const timer = setTimeout(() => fx.poke(winnerSeat), 380);
      return () => clearTimeout(timer);
    }
  }, [stage, round, game.revision, winnerSeat, mine, fx]);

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
    settle(onPlay(card));
  };
  const onTap = useStable((card: number | null) => {
    if (card === null) {
      play(card);
      return;
    }
    Haptics.selectionAsync();
    setChoice(picked === card ? null : { round, card, played: played(card) });
  });
  const onDrop = useStable(play);
  const onHold = useStable((card: number | null) => update({ held: card, out: false }));
  const onOut = useStable((out: boolean) => {
    update({ out });
    if (playable) Haptics.selectionAsync();
  });
  const onHurt = useStable((seat: number) => {
    if (seat !== mine) return;
    fx.shake(0.8);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
  });
  const pick = (mode: "high" | "low") => {
    update({ ace: false, pending: { card: 31, mode } });
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    settle(onPlay(31, mode));
  };
  const bid = useStable((value: number) => settle(onBid(value)));

  const { shakeX, shakeY } = fx;
  const shake = useAnimatedStyle(() => ({
    transform: [{ translateX: shakeX.value }, { translateY: shakeY.value }],
  }));

  const scored = stage === "result" || stage === "finale";
  const bids = game.players.flatMap((player) => player.bid ?? []);
  const predicted =
    scored || stage === "deal" || !bids.length || lesson?.bid !== undefined
      ? null
      : bids.reduce((sum, bid) => sum + bid, 0);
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
  const standing = (id: string, place: number): Standing | null => {
    const player = findPlayer(game, id);
    return player
      ? {
          id,
          place,
          name: player.name,
          bot: !!player.bot,
          color: tints[Math.max(0, seats.indexOf(id))],
          you: id === game.you,
        }
      : null;
  };
  const finale = stage === "finale";
  const champion = finale ? standing(game.winner ?? "", 1) : null;
  const rows = finale
    ? standings(game.players, game.winner ?? "")
        .slice(1)
        .flatMap((group) => group.players.map((player) => standing(player.id, group.place)))
        .filter((row) => row !== null)
    : [];
  const hurry = alarm.at === at && timed ? alarm.left : 0;

  return (
    <View style={styles.screen}>
      <Animated.View style={[styles.fill, shake]}>
        <Backdrop g={g} fx={fx} chairs={chairs} />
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
              bot={!!player.bot}
              offline={!player.connected}
              forfeited={!!player.forfeited}
              lives={player.lives}
              maxLives={game.startingLives}
              bid={stage === "deal" ? null : player.bid}
              taken={player.taken - (game.phase === "trick" && game.lastWinner === id ? 1 : 0)}
              turn={turn}
              bidding={game.phase === "bidding"}
              countdown={turn ? hurry : 0}
              thinking={turn && game.phase === "bidding" && seat !== mine}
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
            fx={fx}
            count={game.count}
            legal={game.legalBids}
            only={lesson?.bid}
            initial={initial}
            color={tints[0]}
            onConfirm={bid}
          />
        )}
        {furnished &&
          placeCards(scene, g, { ...touch, ace: choosing }, picked).map((item) => {
            const hand = item.mine && item.pose.kind !== "play";
            return (
              <Card
                key={`${round}:${item.key}`}
                card={item.card}
                width={size.width}
                height={size.height}
                pose={
                  item.pose.kind === "deal"
                    ? { ...item.pose, delay: item.pose.delay - early }
                    : item.pose
                }
                spawn={item.spawn}
                seat={item.seat}
                color={tints[item.seat]}
                mode={item.mode}
                fx={fx}
                hand={hand}
                peek={!item.mine && ["hand", "play", "peek"].includes(item.pose.kind)}
                ready={
                  hand && playable && !lesson?.waits && (lesson?.card ?? item.card) === item.card
                }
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
      {stage === "result" && game.tie && (
        <Animated.View
          entering={popIn(300)}
          exiting={popOut()}
          pointerEvents="none"
          style={[styles.abs, styles.tie, { top: g.cy - 62 * g.u }]}
        >
          <Panel
            color={colors.paper}
            radius={22 * g.u}
            drop={7 * g.u}
            rim={5}
            tilt={-3}
            style={{ width: 286 * g.u }}
            inner={{ paddingVertical: 12 * g.u, paddingHorizontal: 14 * g.u, gap: 4 * g.u }}
          >
            <Txt size={27 * g.u} color={ink} caps center numberOfLines={1} adjustsFontSizeToFit>
              {t.results.tie}
            </Txt>
            <Txt size={16 * g.u} color={ink} center style={styles.note}>
              {t.results.tieNote}
            </Txt>
          </Panel>
        </Animated.View>
      )}
      {playable && (
        <View
          accessible
          accessibilityLabel={t.table.yourTurn}
          pointerEvents="none"
          style={[
            styles.abs,
            { left: 0, top: g.hintY - 20 * g.u, width: g.width, height: 40 * g.u },
          ]}
        />
      )}
      {!finale && (
        <Hud
          g={g}
          predicted={predicted}
          count={game.count}
          spectators={game.spectatorCount}
          connection={connection}
          onLeave={onLeave}
        />
      )}
      {choosing && (
        <>
          <Pressable
            style={styles.fill}
            onPress={() => update({ ace: false })}
            accessibilityLabel={t.cancel}
          />
          <Chunk
            x={g.cx - 58 * g.u}
            y={g.cy + 108 * g.u}
            size={86 * g.u}
            color={colors.white}
            label={t.table.aceLow}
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
            label={t.table.aceHigh}
            delay={130}
            onPress={() => pick("high")}
          >
            <Image source={{ uri: sprites.high }} style={styles.arrow} />
          </Chunk>
        </>
      )}
      {coach && lesson && <Coach g={g} fx={fx} lesson={lesson} onNext={coach.onNext} />}
      {champion && (
        <Finale
          g={g}
          fx={fx}
          champion={champion}
          rows={rows}
          rematch={rematch}
          inviter={invite ? standing(invite.by, 0) : null}
          until={invite?.until ?? 0}
          onRematch={onRematch}
          onHome={onHome}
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
  chunk: { flex: 1, padding: 5, backgroundColor: ink },
  press: { flex: 1, alignItems: "center", justifyContent: "center" },
  arrow: { width: "74%", height: "74%" },
  tie: { left: 0, right: 0, alignItems: "center" },
  note: { opacity: 0.8 },
});
