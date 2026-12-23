import { Canvas, Circle, Path, Skia } from "@shopify/react-native-skia";
import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import {
  Easing,
  useDerivedValue,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import { winRate, type PlayerStats } from "../../../src/shared/player-stats";
import { cardFaces } from "../assets";
import { formatDecimal, t } from "../strings";
import { colors, ink, seatColors } from "../theme";
import { CardFace } from "../ui/card-face";
import type { Metrics } from "../ui/metrics";
import { Panel } from "../ui/panel";
import { Txt } from "../ui/text";

const ACE_OF_COINS = 31;
const GAP = 0.012;

function finishes(stats: PlayerStats) {
  return [
    { label: t.profile.won, count: stats.wins, color: seatColors[0] },
    { label: t.profile.second, count: stats.secondPlaces, color: seatColors[2] },
    {
      label: t.profile.other,
      count: Math.max(0, stats.matches - stats.wins - stats.secondPlaces),
      color: colors.muted,
    },
  ];
}

function Arc({ size, from, to, color }: { size: number; from: number; to: number; color: string }) {
  const drawn = useSharedValue(0);
  useEffect(() => {
    drawn.set(withDelay(120, withTiming(1, { duration: 620, easing: Easing.out(Easing.cubic) })));
  }, [drawn]);
  const width = size * 0.13;
  const inset = width / 2 + 4;
  const ring = Skia.PathBuilder.Make()
    .addArc(Skia.XYWHRect(inset, inset, size - inset * 2, size - inset * 2), -90, 359.99)
    .build();
  const start = useDerivedValue(() => from * drawn.value);
  const end = useDerivedValue(() => Math.max(from, to - GAP) * drawn.value);
  return (
    <Path path={ring} style="stroke" strokeWidth={width} start={start} end={end} color={color} />
  );
}

export function Finishes({ m, stats }: { m: Metrics; stats: PlayerStats }) {
  const parts = finishes(stats);
  const size = 136 * m.s;
  const width = size * 0.13;
  const total = Math.max(1, stats.matches);
  const arcs = parts.map((part, index) => {
    const before = parts.slice(0, index).reduce((sum, { count }) => sum + count, 0);
    return { ...part, from: before / total, to: (before + part.count) / total };
  });
  return (
    <View style={[styles.row, { gap: 20 * m.s }]}>
      <View style={[styles.middle, { width: size, height: size }]}>
        <Canvas style={StyleSheet.absoluteFill}>
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={size / 2 - width / 2 - 4}
            style="stroke"
            strokeWidth={width + 8}
            color={ink}
          />
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={size / 2 - width / 2 - 4}
            style="stroke"
            strokeWidth={width}
            color={colors.dusk}
          />
          {arcs.map(
            (arc) =>
              arc.count > 0 && (
                <Arc key={arc.color} size={size} from={arc.from} to={arc.to} color={arc.color} />
              ),
          )}
        </Canvas>
        <Txt size={31 * m.s}>{`${winRate(stats)}%`}</Txt>
        <Txt size={12.5 * m.s} color={colors.lilac}>
          {t.profile.winRate}
        </Txt>
      </View>
      <View style={[styles.grow, { gap: 11 * m.s }]}>
        {parts.map((part) => (
          <View key={part.color} style={[styles.row, { gap: 9 * m.s }]}>
            <View style={[styles.key, { borderRadius: 6 * m.s }]}>
              <View
                style={{
                  width: 12 * m.s,
                  height: 12 * m.s,
                  borderRadius: 4 * m.s,
                  backgroundColor: part.color,
                }}
              />
            </View>
            <Txt size={17 * m.s} color={colors.lilac} style={styles.grow}>
              {part.label}
            </Txt>
            <Txt size={23 * m.s}>{part.count}</Txt>
          </View>
        ))}
      </View>
    </View>
  );
}

function Tile({
  m,
  color,
  value,
  label,
}: {
  m: Metrics;
  color: string;
  value: string;
  label: string;
}) {
  return (
    <Panel
      color={color}
      radius={18 * m.s}
      drop={5 * m.s}
      rim={3}
      inner={{ justifyContent: "center", height: 66 * m.s, paddingHorizontal: 13 * m.s }}
    >
      <Txt size={26 * m.s} color={ink}>
        {value}
      </Txt>
      <Txt size={13 * m.s} color={ink} numberOfLines={1} adjustsFontSizeToFit>
        {label}
      </Txt>
    </Panel>
  );
}

export function Highlights({
  m,
  stats,
  tight,
}: {
  m: Metrics;
  stats: PlayerStats;
  tight?: boolean;
}) {
  const gap = 9 * m.s;
  const text = (tight ? 60 : 66) * m.s;
  return (
    <View style={[styles.row, { gap }]}>
      <Panel
        color={seatColors[1]}
        radius={18 * m.s}
        drop={5 * m.s}
        rim={3}
        style={styles.grow}
        inner={{ height: 66 * m.s * 2 + gap + 11 * m.s, padding: 13 * m.s }}
      >
        <View style={[styles.card, { right: (tight ? 18 : 20) * m.s }]}>
          <CardFace face={cardFaces[ACE_OF_COINS]} width={(tight ? 60 : 76) * m.s} />
        </View>
        <Txt
          size={44 * m.s}
          color={ink}
          numberOfLines={1}
          adjustsFontSizeToFit
          style={{ width: text }}
        >
          {stats.acesOfCoinsPlayed ?? 0}
        </Txt>
        <Txt size={14 * m.s} color={ink} style={{ width: text, lineHeight: 17 * m.s }}>
          {t.profile.acesPlayed}
        </Txt>
      </Panel>
      <View style={[styles.grow, { gap }]}>
        <Tile m={m} color={seatColors[2]} value={`${stats.matches}`} label={t.profile.matches} />
        <Tile
          m={m}
          color={seatColors[3]}
          value={
            stats.averageDecisionMs == null
              ? "–"
              : t.profile.seconds(formatDecimal(stats.averageDecisionMs / 1000))
          }
          label={t.profile.averageTurn}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center" },
  middle: { alignItems: "center", justifyContent: "center" },
  grow: { flex: 1 },
  key: { padding: 2.5, backgroundColor: ink },
  card: {
    position: "absolute",
    top: 0,
    bottom: 0,
    justifyContent: "center",
    transform: [{ rotate: "12deg" }],
  },
});
