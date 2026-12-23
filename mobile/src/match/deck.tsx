import * as Haptics from "expo-haptics";
import { memo, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle } from "react-native-reanimated";
import { cardFaces } from "../assets";
import { useNudge } from "../clock";
import { t } from "../strings";
import { seatColors } from "../theme";
import { CardFace } from "../ui/card-face";
import { popOut as fadeAway, popIn as settle } from "../ui/motion";
import { Outlined, Txt } from "../ui/text";
import { useStable } from "./stable";
import { Card } from "./card";
import type { Fx } from "./fx";
import { cardSize, type Geometry, type Pose } from "./layout";
import { popIn } from "./pop";

const TOP = 152;
const WIDTH = 56;
const GAP = 22;
const TAIL = 4;
const BEHIND = 3;
const LABEL = 39;
const SIGN = 40;
const SIGN_MS = 260;
const STRONGEST_FIRST = [3, 2, 1, 0];
const ignore = () => {};

function Beats({ x, y, u, order }: { x: number; y: number; u: number; order: number }) {
  const sway = useNudge(1.6 + order * 0.18);
  const move = useAnimatedStyle(() => ({
    transform: [{ translateX: 4 * u * sway.value }],
  }));
  return (
    <Animated.View
      entering={popIn(300 + order * SIGN_MS)}
      pointerEvents="none"
      style={[
        styles.sign,
        {
          left: x + ((order - 1) * (WIDTH + GAP) - SIGN / 2) * u,
          top: y - (SIGN / 2) * u,
          width: SIGN * u,
          height: SIGN * u,
        },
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

export const Deck = memo(function Deck({
  g,
  fx,
  ranked,
}: {
  g: Geometry;
  fx: Fx;
  ranked: boolean;
}) {
  const { u, cx } = g;
  const [choice, setChoice] = useState<{ card: number; ranked: boolean } | null>(null);
  const picked = choice?.ranked === ranked ? choice.card : null;
  const onTap = useStable((card: number | null) => {
    if (card === null) return;
    Haptics.selectionAsync();
    setChoice(picked === card ? null : { card, ranked });
  });
  const size = cardSize(g);
  const width = WIDTH * u;
  const top = g.seats[1].y + TOP * u;
  const y = top + TAIL * BEHIND * u + width * 0.8;
  return (
    <Animated.View exiting={fadeAway()} pointerEvents="box-none" style={styles.fill}>
      {STRONGEST_FIRST.map((suit, order) => {
        const ace = suit * 10 + 1;
        const x = cx + (order - 1.5) * (WIDTH + GAP) * u;
        const open = picked === ace;
        const rest = { x, y, rot: 0, scale: width / size.width, face: true };
        const pose: Pose = {
          ...rest,
          ...(open && { x: x + (cx - x) * 0.6, y: top + size.height / 2, scale: 1 / 1.1 }),
          z: 1,
          lift: open ? 1 : 0,
          glow: false,
          dim: false,
          gone: false,
          delay: 0,
          kind: "hand",
        };
        return (
          <Animated.View
            key={suit}
            entering={settle(160 + order * 110)}
            pointerEvents="box-none"
            style={[styles.fill, { transformOrigin: [x, y, 0], zIndex: open ? 2 : 0 }]}
          >
            {Array.from({ length: BEHIND }, (_, index) => (
              <View
                key={index}
                pointerEvents="none"
                style={[styles.abs, { left: x - width / 2, top: top + index * TAIL * u }]}
              >
                <CardFace face={cardFaces[ace + BEHIND - index]} width={width} />
              </View>
            ))}
            <Txt
              size={15 * u}
              center
              style={[
                styles.abs,
                { left: x - LABEL * u, width: LABEL * 2 * u, top: y + width * 0.8 + 7 * u },
              ]}
            >
              {t.cards.suits[suit]}
            </Txt>
            <Card
              card={ace}
              width={size.width}
              height={size.height}
              pose={pose}
              spawn={rest}
              seat={0}
              color={seatColors[0]}
              fx={fx}
              hand={false}
              peek
              ready={false}
              line={0}
              onTap={onTap}
              onDrop={ignore}
              onHold={ignore}
              onOut={ignore}
            />
          </Animated.View>
        );
      })}
      {ranked && [0, 1, 2].map((order) => <Beats key={order} x={cx} y={y} u={u} order={order} />)}
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFill },
  abs: { position: "absolute" },
  sign: { position: "absolute", zIndex: 1, alignItems: "center", justifyContent: "center" },
});
