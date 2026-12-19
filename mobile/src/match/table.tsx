import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  FadeOut,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { tableOrder } from "../../../src/client/table-order";
import { findPlayer } from "../../../src/shared/game";
import { Card } from "./card";
import { Confetti, type Shower } from "./effects";
import { AceChoice, Finale, Scrim } from "./finale";
import type { Geometry } from "./geometry";
import { canPlay, placeCards, yourTurn, type Held } from "./layout";
import { Lights, type Spot } from "./lights";
import { Marquee } from "./marquee";
import { RESULT_LEAD_MS, REVEAL_MS, type Scene } from "./scene";
import { Seat } from "./seat";
import type { Sprites } from "./sprites";
import { Curtain, Stage, Valance } from "./stage";

type Props = {
  scene: Scene;
  g: Geometry;
  sprites: Sprites;
  onBid: (prediction: number) => void;
  onPlay: (card: number, mode?: "high" | "low") => void;
  onAgain: () => void;
};

export function Table({ scene, g, sprites, onBid, onPlay, onAgain }: Props) {
  const { game, stage } = scene;
  const { u } = g;
  const order = tableOrder(game);
  const seats = order.seats;
  const round = `${game.matchId}:${game.round}`;
  const moment = `${round}:${game.revision}`;
  const [held, setHeld] = useState<(NonNullable<Held> & { at: string }) | null>(null);
  const [out, setOut] = useState<string | null>(null);
  const [reveal, setReveal] = useState({ round: "", count: 0 });
  const [showers, setShowers] = useState<Shower[]>([]);
  const [dark, setDark] = useState(true);
  const clock = useSharedValue(0);

  useEffect(() => {
    clock.set(withRepeat(withTiming(3600, { duration: 3600000, easing: Easing.linear }), -1));
    const timer = setTimeout(() => setDark(false), 120);
    return () => clearTimeout(timer);
  }, [clock]);

  const holding = held?.at === moment ? held : null;
  const playable = !holding && canPlay(scene);
  const scored = stage === "result" || stage === "end";
  const reveals = useMemo(
    () =>
      [...seats.slice(1), seats[0]].filter((id) => game.results.some((entry) => entry.id === id)),
    [seats, game.results],
  );
  const steps = reveals.length;
  const revealed =
    stage === "end" ? 99 : stage === "result" && reveal.round === round ? reveal.count : 0;

  useEffect(() => {
    if (stage !== "result") return;
    const timers = Array.from({ length: steps + 1 }, (_, index) =>
      setTimeout(
        () => setReveal({ round, count: index < steps ? index + 1 : 99 }),
        RESULT_LEAD_MS + index * REVEAL_MS + (index < steps ? 0 : 200),
      ),
    );
    return () => timers.forEach(clearTimeout);
  }, [stage, round, steps]);

  const winner = stage === "won" || stage === "sweep" ? game.lastWinner : null;
  const tricks = game.players.reduce((sum, player) => sum + player.taken, 0);
  const shower = stage === "won" && winner ? `${round}:${tricks}` : null;
  if (shower && winner && !showers.some((entry) => entry.id === shower)) {
    const seat = seats.indexOf(winner);
    const at = g.seats[seat];
    setShowers([
      ...showers.slice(-1),
      seat === 0
        ? { id: shower, x: g.cx, y: g.cy + 40 * u, spread: 300 * u, fall: 300 * u, count: 34 }
        : {
            id: shower,
            x: at.x,
            y: at.y - g.frameH * 0.62,
            spread: 130 * u,
            fall: 230 * u,
            count: 26,
          },
    ]);
  }

  const focus =
    stage === "table" && (game.phase === "bidding" || game.phase === "playing")
      ? order.current
      : winner
        ? winner
        : stage === "result" && revealed > 0 && revealed <= reveals.length
          ? reveals[revealed - 1]
          : stage === "end"
            ? game.winner
            : null;
  const focusSeat = focus ? seats.indexOf(focus) : -1;
  const spot: Spot =
    focusSeat < 0
      ? { x: g.cx, y: g.cy + 20 * u, r: 200 * u, flat: 0.62, power: 0.5 }
      : focusSeat === 0
        ? { x: g.cx, y: g.height - 128 * u, r: 196 * u, flat: 0.62, power: 1, snap: !!winner }
        : {
            x: g.seats[focusSeat].x,
            y: g.seats[focusSeat].y + 10 * u,
            r: g.frameW * 0.86,
            flat: 1.2,
            power: 1,
            snap: !!winner,
          };

  const latest = useRef({ scene, moment });
  useEffect(() => {
    latest.current = { scene, moment };
  });
  const act = useCallback(
    (key: string, how: "tap" | "drop") => {
      const { scene, moment } = latest.current;
      const card = scene.cards.find((entry) => entry.key === key);
      setOut(null);
      if (!card || card.face === null || !canPlay(scene)) return;
      if (card.face === 31 && scene.game.canChooseAce)
        return setHeld({ key, how: "ace", at: moment });
      setHeld({ key, how, at: moment });
      onPlay(card.face);
    },
    [onPlay],
  );
  const onTap = useCallback((key: string) => act(key, "tap"), [act]);
  const onDrop = useCallback((key: string) => act(key, "drop"), [act]);
  const choosing = holding?.how === "ace";
  const bidding = yourTurn(scene) && game.phase === "bidding";
  const champion = stage === "end" ? findPlayer(game, game.winner ?? "") : null;

  return (
    <View style={styles.screen}>
      <Stage g={g} />
      <Lights g={g} spot={spot} clock={clock} />
      {seats.map((id, seat) => {
        const player = findPlayer(game, id)!;
        const result = game.results.find((entry) => entry.id === id);
        const shown = scored && !!result && reveals.indexOf(id) < revealed;
        const roses = scene.lives[id] ?? player.lives;
        const pending = game.phase === "trick" && game.lastWinner === id && stage !== "sweep";
        return (
          <Seat
            key={id}
            g={g}
            sprites={sprites}
            seat={seat}
            avatar={player.avatar}
            roses={roses}
            lives={scored && !shown ? roses : player.lives}
            bid={player.bid}
            taken={player.taken - (pending ? 1 : 0)}
            active={focus === id && !winner && !scored}
            shaded={focusSeat >= 0 && focus !== id}
            won={winner === id}
            outcome={shown ? (result.lost === 0 ? "hit" : "miss") : null}
            out={player.lives <= 0 && (!scored || !result || shown)}
            plaqueDelay={seat === 0 ? 470 : 0}
          />
        );
      })}
      {choosing && <Scrim onPress={() => setHeld(null)} />}
      <View style={StyleSheet.absoluteFill} pointerEvents="box-none" collapsable={false}>
        {placeCards(scene, g, holding, out).map(({ card, pose, spawn, seat }) => (
          <Card
            key={card.key}
            card={card}
            pose={pose}
            spawn={spawn}
            g={g}
            sprites={sprites}
            own={seat === 0}
            playable={playable}
            trick={game.trick.length}
            clock={clock}
            onTap={onTap}
            onOut={setOut}
            onDrop={onDrop}
          />
        ))}
      </View>
      {showers.map((shower) => (
        <Confetti key={shower.id} shower={shower} sprites={sprites} />
      ))}
      <Marquee
        g={g}
        sprites={sprites}
        clock={clock}
        count={game.count}
        legal={game.legalBids}
        open={bidding}
        target={g.place.plaque}
        onPick={onBid}
      />
      {choosing && (
        <AceChoice
          g={g}
          sprites={sprites}
          clock={clock}
          onPick={(mode) => {
            setHeld({ key: holding.key, how: "tap", at: moment });
            onPlay(31, mode);
          }}
        />
      )}
      {champion && (
        <Finale
          g={g}
          sprites={sprites}
          name={champion.name}
          avatar={champion.avatar}
          onAgain={onAgain}
        />
      )}
      <Curtain g={g} cue={game.matchId ?? ""} />
      <Valance g={g} />
      {dark && (
        <Animated.View
          exiting={FadeOut.duration(180)}
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, styles.dark]}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#07030a" },
  dark: { backgroundColor: "#07030a" },
});
