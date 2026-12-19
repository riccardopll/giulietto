import { useEffect, useMemo, useState } from "react";
import { Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Animated, {
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  useSharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { tableOrder } from "../../../src/client/table-order";
import { findPlayer } from "../../../src/shared/game";
import { avatarImages } from "../assets";
import { fonts, palette } from "../theme";
import { Card } from "./card";
import { Coin, Shower } from "./coin";
import { Disc, type DiscPose } from "./disc";
import { canPlay, chooser, geometry, placeCards, sideOf, wobble, type Geometry } from "./layout";
import { room, spot } from "./light";
import { Pop } from "./pop";
import type { Scene } from "./scene";
import { Seat } from "./seat";
import type { Sprites } from "./sprites";
import { Wood } from "./wood";

type Props = {
  scene: Scene;
  sprites: Sprites;
  onBid: (bid: number) => void;
  onPlay: (card: number, mode?: "high" | "low") => void;
  onAgain: () => void;
};

const AIM = { mass: 1, stiffness: 90, damping: 16 };
const VERDICT_MS = 350;
const JUDGE_MS = 850;

export function Table({ scene, sprites, onBid, onPlay, onAgain }: Props) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const g = useMemo(
    () => geometry(width, height, insets.top, insets.bottom),
    [width, height, insets.top, insets.bottom],
  );
  const { game, stage, cards } = scene;
  const round = `${game.matchId}:${game.round}`;
  const at = `${round}:${game.revision}`;
  const order = tableOrder(game);
  const me = findPlayer(game, game.you);
  const [pending, setPending] = useState<{ key: string; mode?: "high" | "low"; at: string } | null>(
    null,
  );
  const [lifted, setLifted] = useState<string | null>(null);
  const [ace, setAce] = useState<string | null>(null);
  const [picked, setPicked] = useState<{ bid: number; round: string } | null>(null);
  const [judging, setJudging] = useState<string | null>(null);
  const [legal, setLegal] = useState({ round: "", bids: [] as number[] });

  const playable = canPlay(scene) && pending?.at !== at;
  const hold = {
    pending: pending?.at === at ? pending : null,
    lifted,
    ace: playable ? ace : null,
  };
  const placed = placeCards(scene, g, hold);
  const settled = stage !== "set" && stage !== "deal";
  const chosen = me?.bid ?? (picked?.round === round ? picked.bid : null);
  const choosing =
    scene.live &&
    stage === "table" &&
    game.phase === "bidding" &&
    order.current === game.you &&
    chosen === null;
  if (choosing && legal.round !== round) setLegal({ round, bids: game.legalBids });
  const active =
    stage === "table" && (game.phase === "bidding" || game.phase === "playing")
      ? order.current
      : null;
  const winner =
    stage === "won" || stage === "gather" || stage === "sweep" ? game.lastWinner : null;
  const scored = stage === "tally" || stage === "clear" || stage === "finale";
  const leaving = stage === "clear" || stage === "finale";

  useEffect(() => {
    room.width.set(g.width);
    room.lampX.set(g.centre.x);
    room.lampY.set(g.centre.y);
  }, [g]);

  const judged = stage === "tally" ? game.order.join() : "";
  useEffect(() => {
    if (!judged) return;
    const timers = judged
      .split(",")
      .map((id, index) => setTimeout(() => setJudging(id), VERDICT_MS + index * JUDGE_MS - 120));
    return () => {
      timers.forEach(clearTimeout);
      setJudging(null);
    };
  }, [judged]);

  const focus = winner ?? judging ?? active;
  const focusSide = focus ? sideOf(game, focus) : null;
  useEffect(() => {
    if (!focusSide) {
      spot.amount.set(withTiming(0, { duration: 500 }));
      return;
    }
    const seat = g.seats[focusSide];
    const target = choosing
      ? g.centre
      : focusSide === "bottom"
        ? { x: g.width / 2, y: g.row + 6 * g.u }
        : { x: seat.portrait.x, y: seat.portrait.y + 20 * g.u };
    spot.x.set(withSpring(target.x, AIM));
    spot.y.set(withSpring(target.y, AIM));
    spot.amount.set(withTiming(winner ? 1.25 : choosing ? 0.5 : 0.85, { duration: 320 }));
  }, [g, focusSide, winner, choosing]);

  const play = (key: string) => {
    const entity = cards.find((item) => item.key === key);
    if (!entity || !playable) return;
    setLifted(null);
    if (entity.card === 31 || (entity.card === null && game.canChooseAce)) {
      setAce(key);
      return;
    }
    if (entity.card === null) return;
    setPending({ key, at });
    onPlay(entity.card);
  };
  const choose = (mode: "high" | "low") => {
    if (!ace) return;
    setPending({ key: ace, mode, at });
    setAce(null);
    onPlay(31, mode);
  };
  const pick = (bid: number) => {
    if (!choosing || !game.legalBids.includes(bid)) return;
    setPicked({ bid, round });
    onBid(bid);
  };

  const spots = chooser(g, game.count);
  const mySeat = g.seats.bottom;
  const playing = !!me && game.order.includes(game.you);
  const results = new Map(game.results.map((result) => [result.id, result]));
  const turnOf = (id: string) => Math.max(0, game.order.indexOf(id));

  return (
    <View style={styles.screen}>
      <Wood width={width} height={height} />

      {game.players.map((player) => {
        const seat = g.seats[sideOf(game, player.id)];
        const bid = player.id === game.you ? chosen : player.bid;
        if (bid === null || !settled || leaving) return null;
        return Array.from({ length: bid }, (_, index) => {
          const point = seat.pile(index);
          return (
            <Animated.Image
              key={`${round}:${player.id}:slot:${index}`}
              entering={FadeIn.delay(380 + index * 70).duration(260)}
              exiting={FadeOut.duration(200)}
              source={sprites.slot}
              style={[
                styles.mark,
                { left: point.x - 18, top: point.y - 27, width: 36, height: 54 },
              ]}
            />
          );
        });
      })}

      {choosing && (
        <Target
          sprites={sprites}
          x={mySeat.disc.x}
          y={mySeat.disc.y}
          size={mySeat.disc.size * 1.25}
        />
      )}

      {game.players.map((player, index) => {
        const side = sideOf(game, player.id);
        return (
          <Seat
            key={player.id}
            place={g.seats[side]}
            g={g}
            sprites={sprites}
            name={player.name}
            avatar={player.avatar}
            index={index}
            shown
            active={active === player.id}
            won={
              winner === player.id || (judging === player.id && results.get(player.id)?.lost === 0)
            }
            hurt={judging === player.id && (results.get(player.id)?.lost ?? 0) > 0}
            out={player.lives <= 0}
          />
        );
      })}

      {game.players.flatMap((player) => {
        const seat = g.seats[sideOf(game, player.id)];
        const result = results.get(player.id);
        const before = player.lives + (result?.lost ?? 0);
        const exit =
          seat.side === "left"
            ? { x: -40, y: seat.coin.y + 50 }
            : seat.side === "top"
              ? { x: seat.coin.x + 60, y: -40 }
              : { x: width + 40, y: seat.coin.y + (seat.side === "bottom" ? -30 : 50) };
        return Array.from({ length: game.startingLives }, (_, index) => (
          <Coin
            key={`${game.matchId}:${player.id}:coin:${index}`}
            sprites={sprites}
            at={{
              x: seat.coin.x + seat.coinStep.x * index + wobble(`${player.id}${index}`, 1) * 1.5,
              y: seat.coin.y + seat.coinStep.y * index + wobble(`${player.id}${index}`, 2) * 2.5,
            }}
            exit={exit}
            rot={wobble(`${player.id}${index}`, 3) * 40}
            size={26 * g.u}
            z={55 + index}
            shown
            dropDelay={500 + turnOf(player.id) * 90 + index * 110}
            gone={index >= player.lives}
            goneDelay={
              scored
                ? VERDICT_MS + 260 + turnOf(player.id) * JUDGE_MS + (before - 1 - index) * 240
                : 0
            }
          />
        ));
      })}

      {game.players.map((player) => {
        if (player.id === game.you || player.bid === null) return null;
        const seat = g.seats[sideOf(game, player.id)];
        const result = scored ? results.get(player.id) : undefined;
        const pose: DiscPose = leaving
          ? {
              ...seat.entry,
              rot: 0,
              size: seat.disc.size,
              z: 60,
              move: "away",
              delay: turnOf(player.id) * 60,
            }
          : {
              x: seat.disc.x,
              y: seat.disc.y,
              rot: wobble(player.id, 9) * 14,
              size: seat.disc.size,
              z: 60,
              move: "slide",
              delay: 0,
            };
        return (
          <Disc
            key={`${round}:${player.id}:bid`}
            value={player.bid}
            face={sprites.discs[player.bid] ?? sprites.discs[0]}
            sprites={sprites}
            pose={pose}
            spawn={seat.entry}
            pickable={false}
            blocked={false}
            verdict={result ? (result.lost === 0 ? "hit" : "miss") : null}
            verdictDelay={VERDICT_MS + turnOf(player.id) * JUDGE_MS}
          />
        );
      })}

      {playing &&
        settled &&
        spots.map((spotAt, value) => {
          const blocked = legal.round === round && !legal.bids.includes(value);
          const spawn = {
            x: g.centre.x + (value - game.count / 2) * 26 * g.u,
            y: height + 70 * g.u,
          };
          const result = scored ? results.get(game.you) : undefined;
          const pose: DiscPose =
            chosen === value
              ? leaving
                ? { ...mySeat.entry, rot: 0, size: mySeat.disc.size, z: 60, move: "away", delay: 0 }
                : {
                    x: mySeat.disc.x,
                    y: mySeat.disc.y,
                    rot: wobble(value, 8) * 10,
                    size: mySeat.disc.size,
                    z: 345,
                    move: "slam",
                    delay: 0,
                  }
              : chosen !== null
                ? {
                    ...spawn,
                    rot: 0,
                    size: spotAt.size,
                    z: 340,
                    move: "away",
                    delay: Math.abs(value - chosen) * 40,
                  }
                : choosing
                  ? { ...spotAt, z: 350 + value, move: "arc", delay: value * 55 }
                  : { ...spawn, rot: 0, size: spotAt.size, z: 350, move: "hold", delay: 0 };
          return (
            <Disc
              key={`${round}:choice:${value}`}
              value={value}
              face={(blocked ? sprites.blocked : sprites.discs)[value] ?? sprites.discs[0]}
              sprites={sprites}
              pose={pose}
              spawn={spawn}
              pickable={choosing}
              blocked={blocked}
              verdict={chosen === value && result ? (result.lost === 0 ? "hit" : "miss") : null}
              verdictDelay={VERDICT_MS + turnOf(game.you) * JUDGE_MS}
              onPick={pick}
            />
          );
        })}

      {scored &&
        !leaving &&
        game.results.map((result) => {
          const seat = g.seats[sideOf(game, result.id)];
          return (
            <Pop
              key={`${round}:${result.id}:mark`}
              delay={VERDICT_MS + 100 + turnOf(result.id) * JUDGE_MS}
              style={[
                styles.mark,
                styles.verdict,
                { left: seat.mark.x - 21, top: seat.mark.y - 21 },
              ]}
            >
              <Image
                source={result.lost === 0 ? sprites.tick : sprites.cross}
                style={styles.verdictArt}
              />
            </Pop>
          );
        })}

      {scored && !leaving && results.has(game.you) && (
        <Pop
          key={`${round}:verdict`}
          delay={VERDICT_MS + 100 + turnOf(game.you) * JUDGE_MS}
          from={1.7}
          style={[
            styles.mark,
            styles.outcome,
            { left: g.centre.x - 75, top: g.centre.y - 75, transform: [{ rotate: "-5deg" }] },
          ]}
        >
          <Image
            source={results.get(game.you)?.lost === 0 ? sprites.bigTick : sprites.bigCross}
            style={styles.outcomeArt}
          />
        </Pop>
      )}

      {placed.map(({ entity, pose, mine, mode }) => (
        <Card
          key={entity.key}
          id={entity.key}
          card={entity.card}
          pose={pose}
          mode={mode}
          order={entity.deal}
          g={g}
          sprites={sprites}
          draggable={mine && scene.live && stage === "table" && ace === null}
          playable={mine && playable}
          onLift={setLifted}
          onPlay={play}
        />
      ))}

      {hold.ace && (
        <Animated.View
          style={styles.cover}
          entering={FadeIn.duration(160)}
          exiting={FadeOut.duration(160)}
        >
          <Pressable style={[StyleSheet.absoluteFill, styles.hush]} onPress={() => setAce(null)} />
          {(["low", "high"] as const).map((mode, index) => (
            <Pop
              key={mode}
              delay={60 + index * 70}
              style={[
                styles.choice,
                {
                  left: g.centre.x + (index ? 1 : -1) * 62 * g.u - 39,
                  top: g.centre.y + 138 * g.u - 39,
                },
              ]}
            >
              <Pressable
                onPress={() => choose(mode)}
                hitSlop={10}
                accessibilityLabel={`Ace ${mode}`}
              >
                <View style={[styles.medalShadow, { left: 7, top: 10, width: 64, height: 64 }]} />
                <Image
                  source={mode === "high" ? sprites.high : sprites.low}
                  style={styles.choiceArt}
                />
              </Pressable>
            </Pop>
          ))}
        </Animated.View>
      )}

      {stage === "finale" && <Finale g={g} scene={scene} sprites={sprites} onAgain={onAgain} />}
    </View>
  );
}

function Target({ sprites, x, y, size }: { sprites: Sprites; x: number; y: number; size: number }) {
  const beat = useSharedValue(0);
  useEffect(() => {
    beat.set(
      withRepeat(
        withSequence(withTiming(1, { duration: 700 }), withTiming(0, { duration: 700 })),
        -1,
      ),
    );
  }, [beat]);
  const style = useAnimatedStyle(() => ({
    opacity: 0.55 + 0.45 * beat.value,
    transform: [{ scale: 0.96 + 0.08 * beat.value }],
  }));
  return (
    <Animated.Image
      source={sprites.target}
      style={[
        styles.mark,
        { left: x - size / 2, top: y - size / 2, width: size, height: size },
        style,
      ]}
    />
  );
}

function Finale({
  g,
  scene,
  sprites,
  onAgain,
}: {
  g: Geometry;
  scene: Scene;
  sprites: Sprites;
  onAgain: () => void;
}) {
  const { game } = scene;
  const champion = findPlayer(game, game.winner ?? "");
  const size = 148 * g.u;
  const inner = size * 0.76;
  const beat = useSharedValue(0);
  useEffect(() => {
    spot.x.set(withSpring(g.centre.x, AIM));
    spot.y.set(withSpring(g.centre.y - 30 * g.u, AIM));
    spot.amount.set(withTiming(1.3, { duration: 600 }));
    beat.set(
      withRepeat(
        withSequence(withTiming(1, { duration: 800 }), withTiming(0, { duration: 800 })),
        -1,
      ),
    );
  }, [g, beat]);
  const pulse = useAnimatedStyle(() => ({ transform: [{ scale: 1 + 0.06 * beat.value }] }));
  const shine = useAnimatedStyle(() => ({ opacity: 0.5 + 0.5 * beat.value }));
  const at = { x: g.centre.x, y: g.centre.y - 36 * g.u };

  return (
    <Animated.View style={styles.cover} entering={FadeIn.duration(500)}>
      <View style={[StyleSheet.absoluteFill, styles.dusk]} />
      {champion && (
        <>
          <Animated.Image
            source={sprites.glow}
            style={[
              styles.abs,
              {
                left: at.x - size * 1.2,
                top: at.y - size * 1.2,
                width: size * 2.4,
                height: size * 2.4,
              },
              shine,
            ]}
          />
          <Shower sprites={sprites} at={at} count={14} />
          <Pop
            delay={250}
            style={[
              styles.abs,
              { left: at.x - size / 2, top: at.y - size / 2, width: size, height: size },
            ]}
          >
            <View
              style={[
                styles.medalShadow,
                { left: size * 0.06, top: size * 0.09, width: size * 0.88, height: size * 0.88 },
              ]}
            />
            <Image
              source={avatarImages[champion.avatar]}
              style={[
                styles.abs,
                {
                  left: (size - inner) / 2,
                  top: (size - inner) / 2,
                  width: inner,
                  height: inner,
                  borderRadius: inner,
                },
              ]}
            />
            <Image source={sprites.frame} style={[styles.abs, { width: size, height: size }]} />
          </Pop>
          <Pop
            delay={520}
            style={[
              styles.abs,
              styles.plaque,
              {
                left: at.x - 92 * g.u,
                top: at.y + size * 0.42,
                width: 184 * g.u,
                height: 50 * g.u,
              },
            ]}
          >
            <View
              style={[
                styles.slab,
                { left: 4 * g.u, top: 6 * g.u, width: 176 * g.u, height: 40 * g.u },
              ]}
            />
            <Image
              source={sprites.plate}
              style={[styles.abs, { width: 184 * g.u, height: 50 * g.u }]}
            />
            <Text
              style={[
                styles.champion,
                { fontSize: 23 * g.u, width: 140 * g.u, marginTop: -5 * g.u },
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {champion.name.toUpperCase()}
            </Text>
          </Pop>
        </>
      )}
      <Pop
        delay={1100}
        style={[
          styles.abs,
          {
            left: g.centre.x - 48 * g.u,
            top: g.centre.y + 176 * g.u,
            width: 96 * g.u,
            height: 96 * g.u,
          },
        ]}
      >
        <Animated.View style={pulse}>
          <Pressable
            onPress={onAgain}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Play again"
          >
            <View
              style={[
                styles.medalShadow,
                { left: 8 * g.u, top: 11 * g.u, width: 80 * g.u, height: 80 * g.u },
              ]}
            />
            <Image source={sprites.again} style={{ width: 96 * g.u, height: 96 * g.u }} />
          </Pressable>
        </Animated.View>
      </Pop>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.night, overflow: "hidden" },
  abs: { position: "absolute", left: 0, top: 0 },
  mark: { position: "absolute", zIndex: 5 },
  verdict: { width: 42, height: 42, zIndex: 70 },
  verdictArt: { width: 42, height: 42 },
  outcome: { width: 150, height: 150, zIndex: 60 },
  outcomeArt: { width: 150, height: 150, opacity: 0.9 },
  cover: { ...StyleSheet.absoluteFill, zIndex: 600 },
  dusk: { backgroundColor: "rgba(5, 2, 1, 0.62)" },
  hush: { backgroundColor: "rgba(5, 2, 1, 0.42)" },
  choice: { position: "absolute", width: 78, height: 78 },
  choiceArt: { width: 78, height: 78 },
  medalShadow: {
    position: "absolute",
    borderRadius: 999,
    backgroundColor: "#2a1a08",
    shadowColor: "#000",
    shadowOpacity: 0.8,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 7 },
  },
  plaque: { alignItems: "center", justifyContent: "center" },
  slab: {
    position: "absolute",
    borderRadius: 6,
    backgroundColor: "#2a1a08",
    shadowColor: "#000",
    shadowOpacity: 0.75,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 4 },
  },
  champion: {
    fontFamily: fonts.plate,
    color: palette.engraved,
    textAlign: "center",
    letterSpacing: 2,
    textShadowColor: "rgba(255, 244, 196, 0.8)",
    textShadowOffset: { width: 0, height: 1.2 },
    textShadowRadius: 0.6,
  },
});
