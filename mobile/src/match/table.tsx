import { useMemo, useState } from "react";
import { Image, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { tableOrder } from "../../../src/client/table-order";
import { findPlayer } from "../../../src/shared/game";
import { felt } from "../assets";
import { colors } from "../theme";
import { Card } from "./card";
import { canPlay, geometry, placeCards, trickNumber } from "./layout";
import type { Scene } from "./scene";
import { Seat } from "./seat";

export function Table({ scene, onPlay }: { scene: Scene; onPlay: (card: number) => void }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const g = useMemo(
    () => geometry(width, height, insets.top, insets.bottom),
    [width, height, insets.top, insets.bottom],
  );
  const [picked, setPicked] = useState<{ card: number; at: string } | null>(null);
  const { game, stage } = scene;
  const hand = `${game.matchId}:${game.round}`;
  const at = `${hand}:${game.revision}`;
  const pending = picked?.at === at ? picked.card : null;
  const playable = pending === null && canPlay(scene);
  const order = tableOrder(game);
  const inPlay = game.phase === "playing" || game.phase === "trick";
  const winner = game.phase === "trick" ? game.lastWinner : null;

  return (
    <View style={styles.screen}>
      <View style={[styles.header, { top: insets.top }]}>
        <Text style={styles.wordmark}>Giulietto</Text>
        <Text style={styles.trick}>
          {inPlay ? `Trick ${trickNumber(game)} of ${game.count}` : "Hand complete"}
        </Text>
      </View>
      <View style={[styles.table, g.table]}>
        <Image source={felt} style={styles.felt} resizeMode="cover" />
        <View style={[styles.felt, styles.vignette]} />
      </View>
      {order.seats.map((id, index) => {
        const player = findPlayer(game, id)!;
        return (
          <Seat
            key={id}
            player={player}
            {...g.seats[index]}
            self={index === 0}
            turn={stage === "table" && order.current === id}
            won={stage !== "table" && winner === id}
            collecting={stage === "sweep" && winner === id}
            taken={player.taken - (winner === id ? 1 : 0)}
          />
        );
      })}
      {placeCards(scene, g, pending).map(({ card, pose, spawn }) => (
        <Card
          key={`${hand}:${card}`}
          card={card}
          width={g.cardW}
          height={g.cardH}
          pose={pose}
          spawn={spawn}
          onPress={
            playable && pose.zone === "hand"
              ? () => {
                  setPicked({ card, at });
                  onPlay(card);
                }
              : undefined
          }
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: {
    position: "absolute",
    left: 20,
    right: 68,
    height: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  wordmark: { fontSize: 24, fontWeight: "800", fontStyle: "italic", color: colors.primary },
  trick: { fontSize: 14, fontWeight: "600", color: colors.mutedForeground },
  table: {
    position: "absolute",
    borderRadius: 44,
    borderWidth: 6,
    borderColor: colors.secondaryForeground,
    backgroundColor: colors.felt,
    overflow: "hidden",
  },
  felt: { position: "absolute", left: 0, top: 0, width: "100%", height: "100%" },
  vignette: {
    backgroundImage:
      "radial-gradient(ellipse at 45% 30%, rgba(243, 226, 234, 0.04) 15%, rgba(103, 70, 83, 0.27) 100%)",
  },
});
