import * as Haptics from "expo-haptics";
import { useEffect, useMemo, useRef, useState } from "react";
import { Image, Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { standings } from "../../../src/client/standings";
import { tableOrder } from "../../../src/client/table-order";
import type { EmoteId } from "../../../src/shared/emotes";
import { findPlayer, SEATS, type GameView } from "../../../src/shared/game";
import { t } from "../strings";
import { box } from "../ui/box";
import { useInsets } from "../ui/metrics";
import { afterPaint } from "../ui/motion";
import { chairColors, colors, ink } from "../theme";
import { Backdrop, Sparks } from "./backdrop";
import { Card } from "./card";
import { Coach } from "./coach";
import { Comeback } from "./comeback";
import { TimeBar } from "./drain";
import { SeatEmote, useWaiting } from "./emotes";
import { Finale, type Standing } from "./finale";
import { createFx } from "./fx";
import { Hud, Spectating } from "./hud";
import { stillWanted, trickFor, type Early } from "./intent";
import { canBid, canPlay, cardSize, geometry, handRise, placeCards, type Touch } from "./layout";
import type { Lesson } from "./lesson";
import { Prediction } from "./prediction";
import { CARDS_MS, DECK_MS, FIRST_DECK_MS, type Scene } from "./scene";
import { Seat } from "./seat";
import { popIn, popOut } from "./pop";
import { sprites } from "./sprites";
import { useStable } from "./stable";
import { countdown } from "./timer";
import { EmoteButton, Tray } from "./tray";
import { TUNING } from "./tuning";

const IDLE: Touch = { pending: null, ace: false, held: null, out: false };
const URGENT_MS = 5000;
const SLIDE = { duration: 500, easing: Easing.inOut(Easing.cubic) };
const MENU = { duration: TUNING.menuMs, easing: Easing.out(Easing.quad) };
const TRICK = {
  other: { power: TUNING.shakeTrickOther, buzz: null },
  wanted: { power: TUNING.shakeTrickWanted, buzz: Haptics.NotificationFeedbackType.Success },
  extra: { power: TUNING.shakeTrickExtra, buzz: Haptics.NotificationFeedbackType.Warning },
};
type Outcome = void | Promise<boolean>;

function Chunk({
  x,
  y,
  size,
  color,
  delay,
  onPress,
  children,
}: {
  x: number;
  y: number;
  size: number;
  color: string;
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
      style={[box.abs, { left: x - size / 2, top: y - size / 2, width: size, height: size }]}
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
        >
          {children}
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
}

function lostBy(game: Scene["game"]) {
  return game.results.find((result) => result.id === game.you)?.lost;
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
  talk,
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
  talk?: { live: GameView; onSend: (emote: EmoteId) => void };
  onBid: (bid: number) => Outcome;
  onPlay: (card: number, mode?: "high" | "low") => Outcome;
  onLeave: () => void;
  onHome: () => void;
  onRematch?: () => void;
  onReady: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const { game, stage } = scene;
  const { top, bottom } = useInsets();
  const players = tableOrder(game).seats.length;
  const me = findPlayer(game, game.you);
  const watcher = !me;
  const coached = !!coach;
  const g = useMemo(
    () => geometry(width, height, top, bottom, players, watcher, coached),
    [width, height, top, bottom, players, watcher, coached],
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
  const at = [round, game.phase, game.turn, game.trick.length, me?.hand.length].join(":");
  const [raw, setRaw] = useState({ round, at, ...IDLE });
  const current = (saved: typeof raw): Touch => {
    if (saved.at === at) return saved;
    const holds = saved.round === round && saved.held !== null && me?.hand.includes(saved.held);
    return holds ? { ...IDLE, held: saved.held, out: saved.out } : IDLE;
  };
  const touch = current(raw);
  const update = (patch: Partial<Touch>) =>
    setRaw((before) => ({ ...current(before), ...patch, round, at }));

  const settle = (outcome: Outcome) => {
    void Promise.resolve(outcome).then((sent) => {
      if (sent === false) setRaw({ round: "", at: "", ...IDLE });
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
  const played = (card: number) => game.trick.some((move) => move.card === card);
  const picked =
    choice && choice.round === round && choice.played === played(choice.card)
      ? choice.card
      : (lesson?.card ?? null);
  const allowed = (card: number | null) => !lesson?.waits && (lesson?.card ?? card) === card;
  const bidding = canBid(scene);
  const winnerSeat = seats.indexOf(game.lastWinner ?? "");
  const turnSeat = stage === "table" ? seats.indexOf(order.current ?? "") : -1;
  const paused = stage === "result" && game.phase === "results" && game.deadline > 0;
  const size = cardSize(g);
  const arrived = scene.at;
  const trick = trickFor(game);

  useEffect(() => {
    fx.turn.forEach((lamp, seat) => {
      lamp.set(withTiming(seat === turnSeat ? 1 : 0, { duration: 220 }));
    });
    fx.busy.set(withTiming(turnSeat < 0 ? 0 : 1, { duration: 220 }));
    if (turnSeat === mine) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, [turnSeat, mine, fx]);

  useEffect(() => {
    if (turnSeat < 0 && !paused) return;
    const { left, total } = scene.live
      ? countdown(game, arrived, Date.now())
      : { left: 0, total: 0 };
    fx.urgent.set(0);
    if (!total) {
      fx.timer.set(1);
      return;
    }
    fx.timer.set(left / total);
    fx.timer.set(withTiming(0, { duration: left, easing: Easing.linear }));
    if (paused) return;
    const warn = setTimeout(
      () => {
        fx.urgent.set(1);
        if (turnSeat === mine) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      },
      Math.max(0, left - URGENT_MS),
    );
    return () => clearTimeout(warn);
  }, [scene.live, game, arrived, turnSeat, paused, mine, fx]);

  useEffect(() => {
    if (stage === "won" && winnerSeat >= 0) {
      fx.crown(winnerSeat);
      const { power, buzz } = TRICK[trick];
      fx.shake(power);
      if (buzz) Haptics.notificationAsync(buzz);
      else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    if (stage === "sweep" && winnerSeat >= 0) {
      const timer = setTimeout(() => fx.poke(winnerSeat), 380);
      return () => clearTimeout(timer);
    }
  }, [stage, at, winnerSeat, trick, fx]);

  const kept = stage === "result" && !game.tie && lostBy(game) === 0;
  useEffect(() => {
    if (kept) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }, [kept]);

  const ahead = useRef<Early | null>(null);
  const wait = useStable((card: number) => {
    ahead.current = { round, card, at: Date.now() };
  });
  const play = (card: number | null) => {
    if (!playable) return;
    setChoice(null);
    if (card === null || card === 31) {
      update({ ace: true, held: null, out: false });
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      return;
    }
    update({ pending: { card }, held: null, out: false });
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    settle(onPlay(card));
  };
  const onTap = useStable((card: number | null) => {
    if (card === null) {
      play(card);
      return;
    }
    if (picked === card && me?.hand.includes(card) && playable && allowed(card)) {
      play(card);
      return;
    }
    Haptics.selectionAsync();
    ahead.current = null;
    if (picked === card && me?.hand.includes(card)) wait(card);
    setChoice(picked === card ? null : { round, card, played: played(card) });
  });
  const onDrop = useStable((card: number | null) => {
    if (playable && allowed(card)) play(card);
    else if (card !== null) wait(card);
  });
  const onTurn = useStable(() => {
    const move = ahead.current;
    ahead.current = null;
    if (!move || !stillWanted(move, round, Date.now())) return;
    if (me?.hand.includes(move.card) && allowed(move.card)) play(move.card);
  });
  useEffect(() => {
    if (playable) onTurn();
  }, [playable, onTurn]);
  const onLand = useStable((seat: number) => {
    if (seat === mine) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  });
  const onHold = useStable((card: number | null) => update({ held: card, out: false }));
  const onOut = useStable((out: boolean) => {
    update({ out });
    if (playable) Haptics.selectionAsync();
  });
  const onHurt = useStable((seat: number, left: number) => {
    if (seat !== mine) return;
    fx.shake(left > 0 ? TUNING.shakeHurt : TUNING.shakeLastLife);
    Haptics.notificationAsync(
      left === 0
        ? Haptics.NotificationFeedbackType.Error
        : Haptics.NotificationFeedbackType.Warning,
    );
  });
  const pick = (mode: "high" | "low") => {
    update({ ace: false, pending: { card: 31, mode } });
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    settle(onPlay(31, mode));
  };
  const bid = useStable(onBid);

  const watching = !game.order.includes(game.you);
  const middle = g.height / 2 - g.cy;
  const host = game.public || game.host === game.you ? undefined : findPlayer(game, game.host);
  const table = host ? t.table.tableOf(host.name) : "";
  const drop = useSharedValue(watching ? middle : 0);
  useEffect(() => {
    drop.set(withTiming(watching ? middle : 0, SLIDE));
  }, [watching, middle, drop]);
  const slide = useAnimatedStyle(() => ({ transform: [{ translateY: drop.value }] }));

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
  const revived = stage === "result" && game.tie;

  const talks = !!talk && !!me && !finale;
  const live = talk?.live ?? game;
  const waiting = useWaiting(findPlayer(live, game.you)?.emote, live.serverTime);
  const [opened, setOpened] = useState(false);
  const tray = opened && talks;
  const onClose = useStable(() => setOpened(false));
  const queued = useRef<EmoteId | null>(null);
  const say = useStable(() => {
    if (waiting || !queued.current) return;
    talk?.onSend(queued.current);
    queued.current = null;
  });
  const onSend = useStable((id: EmoteId) => {
    setOpened(false);
    queued.current = id;
    say();
  });
  useEffect(() => say(), [waiting, say]);
  useEffect(() => {
    fx.menu.set(withTiming(tray ? 1 : 0, MENU));
  }, [tray, fx]);

  return (
    <View style={styles.screen}>
      <Animated.View style={[styles.fill, shake]}>
        <Backdrop g={g} fx={fx} chairs={chairs} drop={drop} />
        <Animated.View style={[styles.fill, slide]} pointerEvents="box-none">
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
                dealt={player.hand.length > 0 || player.bid !== null}
                bid={stage === "deal" ? null : player.bid}
                taken={player.taken - (game.phase === "trick" && game.lastWinner === id ? 1 : 0)}
                turn={turn}
                bidding={game.phase === "bidding"}
                won={(stage === "won" || stage === "sweep") && game.lastWinner === id}
                lost={result ? result.lost : null}
                revived={revived && player.lives > 0}
                centre={g.deck}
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
              color={tints[0]}
              hidden={tray}
              onBid={bid}
            />
          )}
          {(playable || choosing) && (
            <TimeBar g={g} fx={fx} color={tints[0]} label={t.table.yourTurn} />
          )}
          {paused && <TimeBar g={g} fx={fx} color={colors.lilac} label={t.table.nextRound} />}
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
                  peek={item.seat !== mine && ["hand", "play", "peek"].includes(item.pose.kind)}
                  hidden={hand && tray}
                  ready={hand && playable && allowed(item.card)}
                  line={g.floor - 226 * g.u - handRise(game, g)}
                  onTap={onTap}
                  onDrop={onDrop}
                  onHold={onHold}
                  onOut={onOut}
                  onLand={onLand}
                />
              );
            })}
          <Sparks fx={fx} />
        </Animated.View>
      </Animated.View>
      {revived && (
        <Animated.View style={[styles.fill, slide]} pointerEvents="none">
          <Comeback g={g} />
        </Animated.View>
      )}
      {!finale && (
        <Hud
          g={g}
          slide={slide}
          predicted={predicted}
          count={game.count}
          spectators={game.spectatorCount}
          connection={connection}
          talks={talks}
          onLeave={onLeave}
        />
      )}
      {talk && !finale && (
        <Animated.View style={[styles.fill, slide]} pointerEvents="none">
          {seats.map((id, seat) => {
            const emote = findPlayer(live, id)?.emote;
            return (
              emote && (
                <SeatEmote
                  key={id}
                  g={g}
                  spot={g.seats[seat]}
                  emote={emote}
                  serverTime={live.serverTime}
                />
              )
            );
          })}
        </Animated.View>
      )}
      {talks && furnished && (
        <Animated.View style={[styles.fill, slide]} pointerEvents="box-none">
          <EmoteButton g={g} open={tray} onPress={() => setOpened(!opened)} />
        </Animated.View>
      )}
      {watching && !finale && <Spectating g={g} table={table} />}
      {choosing && (
        <>
          <Pressable style={styles.fill} onPress={() => update({ ace: false })} />
          <Chunk
            x={g.cx - 58 * g.u}
            y={g.focus + 108 * g.u}
            size={86 * g.u}
            color={colors.white}
            delay={60}
            onPress={() => pick("low")}
          >
            <Image source={{ uri: sprites.low }} style={styles.arrow} />
          </Chunk>
          <Chunk
            x={g.cx + 58 * g.u}
            y={g.focus + 108 * g.u}
            size={86 * g.u}
            color={colors.white}
            delay={130}
            onPress={() => pick("high")}
          >
            <Image source={{ uri: sprites.high }} style={styles.arrow} />
          </Chunk>
        </>
      )}
      {talks && furnished && <Tray g={g} fx={fx} open={tray} onClose={onClose} onSend={onSend} />}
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
});
