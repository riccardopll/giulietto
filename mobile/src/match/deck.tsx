import * as Haptics from "expo-haptics";
import { memo, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle } from "react-native-reanimated";
import { cardFaces } from "../assets";
import { useNudge } from "../clock";
import { t } from "../strings";
import { seatColors } from "../theme";
import { box } from "../ui/box";
import { CardFace } from "../ui/card-face";
import { popOut as fadeAway, popIn as settle } from "../ui/motion";
import { Outlined, Txt } from "../ui/text";
import { useStable } from "./stable";
import { Card } from "./card";
import type { Fx } from "./fx";
import { cardSize, type Geometry, type Pose } from "./layout";
import { popIn } from "./pop";

const MIDDLE = 162;
const SIDE = 16;
const GAP = 16;
const TAIL = 4;
const SIGN = 40;
const SIGN_MS = 260;
const DUEL_MS = 1300;
const ignore = () => {};

type Pile = { cards: number[]; name: string };
type Spot = { x: number; y: number; width: number };

function Shown({
  g,
  fx,
  card,
  spot,
  look,
  onTap,
}: {
  g: Geometry;
  fx: Fx;
  card: number;
  spot: Spot;
  look?: Partial<Pose>;
  onTap?: (card: number | null) => void;
}) {
  const size = cardSize(g);
  const rest = { x: spot.x, y: spot.y, rot: 0, scale: spot.width / size.width, face: true };
  const pose: Pose = {
    ...rest,
    z: 1,
    lift: 0,
    glow: false,
    dim: false,
    gone: false,
    delay: 0,
    kind: "hand",
    ...look,
  };
  return (
    <Card
      card={card}
      width={size.width}
      height={size.height}
      pose={pose}
      spawn={rest}
      seat={0}
      color={seatColors[0]}
      fx={fx}
      hand={false}
      peek={!!onTap}
      ready={false}
      line={0}
      onTap={onTap ?? ignore}
      onDrop={ignore}
      onHold={ignore}
      onOut={ignore}
    />
  );
}

function Beats({ x, y, u, delay }: { x: number; y: number; u: number; delay: number }) {
  const sway = useNudge(delay / 1000 + 1.3);
  const move = useAnimatedStyle(() => ({
    transform: [{ translateX: 4 * u * sway.value }],
  }));
  return (
    <Animated.View
      entering={popIn(delay)}
      pointerEvents="none"
      style={[
        styles.sign,
        { left: x - (SIGN / 2) * u, top: y - (SIGN / 2) * u, width: SIGN * u, height: SIGN * u },
      ]}
    >
      <Animated.View style={move}>
        <Outlined size={30 * u} color={seatColors[0]} rim={3 * u}>
          {">"}
        </Outlined>
      </Animated.View>
    </Animated.View>
  );
}

function Row({ g, fx, piles }: { g: Geometry; fx: Fx; piles: Pile[] }) {
  const { u } = g;
  const [picked, setPicked] = useState<number | null>(null);
  const onTap = useStable((card: number | null) => {
    Haptics.selectionAsync();
    setPicked(picked === card ? null : card);
  });
  const last = piles.length - 1;
  const gap = GAP * u;
  const width = (g.width - SIDE * 2 * u - gap * last) / piles.length;
  const y = g.floor - MIDDLE * u;
  const at = (order: number) => g.cx + (order - last / 2) * (width + gap);
  return (
    <>
      {piles.map((pile, order) => {
        const spot = { x: at(order), y, width };
        const [top, ...behind] = pile.cards;
        const open = picked === top;
        const look = open
          ? { x: spot.x + (g.cx - spot.x) * 0.6, scale: 1 / 1.1, lift: 1 }
          : undefined;
        return (
          <Animated.View
            key={pile.name}
            entering={settle(160 + order * 110)}
            pointerEvents="box-none"
            style={[styles.fill, { transformOrigin: [spot.x, y, 0], zIndex: open ? 2 : 0 }]}
          >
            <Txt
              size={16 * u}
              center
              numberOfLines={1}
              style={[
                box.abs,
                {
                  left: spot.x - (width + gap) / 2,
                  width: width + gap,
                  top: y + width * 0.8 + 9 * u,
                },
              ]}
            >
              {pile.name}
            </Txt>
            {behind.map((card, index) => (
              <View
                key={card}
                pointerEvents="none"
                style={[
                  box.abs,
                  { left: spot.x - width / 2, top: y - width * 0.8 - (index + 1) * TAIL * u },
                  { zIndex: -index - 1 },
                ]}
              >
                <CardFace face={cardFaces[card]} width={width} />
              </View>
            ))}
            <Shown g={g} fx={fx} card={top} spot={spot} look={look} onTap={onTap} />
          </Animated.View>
        );
      })}
      {piles.slice(1).map((pile, order) => (
        <Beats key={pile.name} x={at(order + 0.5)} y={y} u={u} delay={300 + order * SIGN_MS} />
      ))}
    </>
  );
}

export const Ranks = memo(function Ranks({ g, fx }: { g: Geometry; fx: Fx }) {
  const { ranks } = t.cards;
  const piles = [
    { cards: [30], name: ranks[10] },
    { cards: [29], name: ranks[9] },
    { cards: [28], name: ranks[8] },
    { cards: [27, 26, 25, 24], name: t.tutorial.numbers },
    { cards: [21], name: ranks[1] },
  ];
  return (
    <Animated.View exiting={fadeAway()} pointerEvents="box-none" style={styles.fill}>
      <Row g={g} fx={fx} piles={piles} />
    </Animated.View>
  );
});

function Duel({ g, fx }: { g: Geometry; fx: Fx }) {
  const { u, cx, trickW } = g;
  const y = g.cy + 62 * u;
  const winner = { x: cx - 46 * u, y, width: trickW * 1.3 };
  const loser = { x: cx + 54 * u, y, width: trickW };
  return (
    <>
      <Animated.View
        entering={settle(DUEL_MS)}
        pointerEvents="none"
        style={[styles.fill, { transformOrigin: [cx, y, 0] }]}
      >
        <Shown g={g} fx={fx} card={30} spot={loser} look={{ dim: true }} />
        <Shown g={g} fx={fx} card={32} spot={winner} look={{ glow: true }} />
      </Animated.View>
      <Beats x={cx + 10 * u} y={y} u={u} delay={DUEL_MS + SIGN_MS} />
    </>
  );
}

export const Suits = memo(function Suits({ g, fx }: { g: Geometry; fx: Fx }) {
  const [clubs, swords, cups, coins] = t.cards.suits;
  const piles = [
    { cards: [31], name: coins },
    { cards: [21], name: cups },
    { cards: [11], name: swords },
    { cards: [1], name: clubs },
  ];
  return (
    <Animated.View exiting={fadeAway()} pointerEvents="box-none" style={styles.fill}>
      <Duel g={g} fx={fx} />
      <Row g={g} fx={fx} piles={piles} />
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFill },
  sign: { position: "absolute", zIndex: 1, alignItems: "center", justifyContent: "center" },
});
