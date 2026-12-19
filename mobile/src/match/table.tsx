import { useCallback, useEffect, useMemo, useState } from "react";
import { StyleSheet, useWindowDimensions } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { tableOrder } from "../../../src/client/table-order";
import { findPlayer } from "../../../src/shared/game";
import { ink } from "../theme";
import { Card } from "./card";
import { Ink, useIdle, type SeatInk } from "./ink";
import { canBid, canPlay, geometry, placeCards, turnAngle } from "./layout";
import { Finale, Flourish } from "./over";
import { Page } from "./page";
import { AceChoice, Rack, Slam } from "./rack";
import type { Scene } from "./scene";

type Props = {
  scene: Scene;
  back: string;
  onBid: (bid: number) => void;
  onPlay: (card: number, mode?: "high" | "low") => void;
  onAgain: () => void;
};

export function Table({ scene, back, onBid, onPlay, onAgain }: Props) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const g = useMemo(
    () => geometry(width, height, insets.top, insets.bottom),
    [width, height, insets.top, insets.bottom],
  );
  const idle = useIdle();
  const jolt = useSharedValue(0);
  const { game, stage } = scene;
  const round = `${game.matchId}:${game.round}`;
  const at = `${round}:${game.revision}`;
  const [played, setPlayed] = useState<{ at: string; card: number; mode?: "high" | "low" } | null>(
    null,
  );
  const [held, setHeld] = useState<number | null>(null);
  const [asked, setAsked] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [stamped, setStamped] = useState<{ round: string; bid: number } | null>(null);
  const [racked, setRacked] = useState<string | null>(null);

  const order = tableOrder(game);
  const playable = canPlay(scene) && played?.at !== at;
  const ask = asked === at && playable;
  const local = {
    pending: played?.at === at ? played : null,
    held,
    ask,
  };
  const acting = stage === "table" && (game.phase === "bidding" || game.phase === "playing");
  const judged = game.phase === "results" || game.phase === "finished" || stage === "results";
  const trickDone =
    game.phase === "trick" && (stage === "table" || stage === "won" || stage === "gather");

  const hit = useCallback(
    (force: number) => {
      jolt.set(
        withSequence(
          withTiming(force, { duration: 45 }),
          withSpring(0, { duration: 560, dampingRatio: 0.32 }),
        ),
      );
    },
    [jolt],
  );
  const tap = useCallback(() => hit(0.45), [hit]);
  const thump = useCallback(() => hit(1), [hit]);

  const losses = judged
    ? game.results
        .flatMap((result) =>
          Array.from(
            { length: result.lost },
            (_, nth) => 300 + Math.max(0, game.order.indexOf(result.id)) * 720 + 530 + nth * 260,
          ),
        )
        .join()
    : "";
  useEffect(() => {
    const timers = losses
      .split(",")
      .filter(Boolean)
      .map((ms) => setTimeout(() => hit(0.7), Number(ms)));
    return () => timers.forEach(clearTimeout);
  }, [losses, hit]);
  useEffect(() => {
    if (stage !== "sweep") return;
    const timer = setTimeout(() => hit(0.4), 330);
    return () => clearTimeout(timer);
  }, [stage, hit]);

  const seats: SeatInk[] = order.seats.map((id, index) => {
    const player = findPlayer(game, id)!;
    const result = judged ? game.results.find((entry) => entry.id === id) : undefined;
    const mine = index === 0;
    return {
      id,
      bid: !mine
        ? player.bid
        : stamped?.round === round
          ? stamped.bid
          : picked === round
            ? null
            : player.bid,
      stampDelay: mine ? 0 : 190,
      taken: player.taken - (trickDone && game.lastWinner === id ? 1 : 0),
      tallyDelay: 300,
      lives: player.lives,
      total: game.startingLives,
      turn: acting && order.current === id,
      out: player.lives <= 0 && game.phase !== "lobby",
      verdict: result
        ? { lost: result.lost, delay: 300 + Math.max(0, game.order.indexOf(id)) * 720 }
        : null,
    };
  });

  const drop = useCallback(
    (card: number | null, play: boolean) => {
      setHeld(null);
      if (!play) return;
      if (card === 31 || card === null) return setAsked(at);
      setPlayed({ at, card });
      onPlay(card);
    },
    [at, onPlay],
  );
  const choose = useCallback(
    (mode: "high" | "low") => {
      hit(0.6);
      setAsked(null);
      setPlayed({ at, card: 31, mode });
      onPlay(31, mode);
    },
    [at, hit, onPlay],
  );
  const cancel = useCallback(() => setAsked(null), []);
  const pick = useCallback(
    (bid: number) => {
      setPicked(round);
      onBid(bid);
    },
    [round, onBid],
  );
  const slam = useCallback(
    (bid: number) => {
      setStamped({ round, bid });
      hit(1);
    },
    [round, hit],
  );
  const stow = useCallback(() => setRacked(round), [round]);

  const shake = useAnimatedStyle(() => ({
    transform: [
      { translateY: jolt.value * 4.5 },
      { rotate: `${jolt.value * 0.3}deg` },
      { scale: 1 + jolt.value * 0.007 },
    ],
  }));

  const rack = racked !== round && (picked === round || canBid(scene));
  const winner = game.trick.find((move) => move.player === game.lastWinner);
  const winnerSeat = order.seats.indexOf(game.lastWinner ?? "");
  const won =
    game.phase === "trick" &&
    winner &&
    winnerSeat >= 0 &&
    (stage === "won" || stage === "gather" || stage === "sweep");
  const champion = game.winner ? findPlayer(game, game.winner) : undefined;
  const cards = placeCards(scene, g, local);
  const pile = cards.filter((entry) => entry.pose.zone === "trick").length;
  const portraits = order.seats.map((id) => findPlayer(game, id)!);
  const mine = seats[0].verdict;
  const outcome =
    mine && !(game.phase === "finished" && stage === "table")
      ? { lost: mine.lost, delay: mine.delay + 440 }
      : null;

  return (
    <Animated.View style={[styles.screen, shake]}>
      <Page g={g} seats={portraits} />
      <Ink
        g={g}
        seats={seats}
        angle={acting || game.phase === "trick" ? turnAngle(game, g) : null}
        round={round}
        match={game.matchId ?? ""}
        outcome={outcome}
        fading={stage === "clear"}
        idle={idle}
      />
      {cards.map(({ key, card, mode, mine, fidget, pose, spawn }, index) => (
        <Card
          key={`${round}:${key}`}
          card={card}
          mode={mode}
          pose={pose}
          spawn={spawn}
          g={g}
          back={back}
          mine={mine}
          fidget={fidget}
          playable={playable && !ask}
          pile={pose.zone === "trick" && pose.move === "fly" ? pile : 0}
          order={index}
          idle={idle}
          onDrop={drop}
          onHold={setHeld}
        />
      ))}
      {won && (
        <Flourish
          key={`${round}:${game.played.length}`}
          x={g.slots[winnerSeat].x}
          y={g.slots[winnerSeat].y}
          rx={g.card.w * g.trickScale * 0.82}
          ry={g.card.h * g.trickScale * 0.68}
          seed={game.played.length + winnerSeat}
          fading={stage === "sweep"}
        />
      )}
      {order.seats.map((id, index) => {
        const bid = findPlayer(game, id)!.bid;
        const spot = g.seats[index].stamp;
        return index > 0 && bid !== null && stage !== "clear" && !judged ? (
          <Slam
            key={`${round}:${id}`}
            x={spot.x}
            y={spot.y}
            size={spot.size + 6}
            label={bid}
            onHit={tap}
          />
        ) : null;
      })}
      {mine && (
        <Slam
          key={`${round}:verdict`}
          x={g.cx}
          y={g.cy}
          size={g.radius * 0.86}
          label={mine.lost || "tick"}
          tint={mine.lost ? ink.vermilion : ink.green}
          delay={mine.delay + 250}
          onHit={thump}
        />
      )}
      {rack && (
        <Rack
          key={round}
          g={g}
          count={game.count}
          legal={game.legalBids}
          onPick={pick}
          onSlam={slam}
          onDone={stow}
        />
      )}
      {ask && <AceChoice g={g} onChoose={choose} onCancel={cancel} />}
      {game.phase === "finished" && stage === "table" && (
        <Finale
          key={game.matchId}
          g={g}
          name={champion?.name ?? "No one"}
          avatar={champion?.avatar ?? null}
          onAgain={onAgain}
          onHit={thump}
        />
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: ink.paper },
});
