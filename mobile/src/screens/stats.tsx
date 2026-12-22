import { StyleSheet, View } from "react-native";
import { winRate, type PlayerStats } from "../../../src/shared/player-stats";
import { t } from "../strings";
import { colors, ink, seatColors } from "../theme";
import type { Metrics } from "../ui/metrics";
import { Txt } from "../ui/text";

const decimal = (value: number) => value.toFixed(1);

function headline(stats: PlayerStats) {
  return [
    { label: t.profile.matches, value: `${stats.matches}` },
    { label: t.profile.wins, value: `${stats.wins}` },
    { label: t.profile.winRate, value: `${winRate(stats)}%` },
  ];
}

function details(stats: PlayerStats) {
  return [
    { label: t.profile.acesPlayed, value: `${stats.acesOfCoinsPlayed ?? "–"}` },
    {
      label: t.profile.averagePrediction,
      value: stats.averagePrediction == null ? "–" : decimal(stats.averagePrediction),
    },
    {
      label: t.profile.averageTurn,
      value:
        stats.averageDecisionMs == null
          ? "–"
          : t.profile.seconds(decimal(stats.averageDecisionMs / 1000)),
    },
  ];
}

export function Tiles({ m, stats, light }: { m: Metrics; stats: PlayerStats; light?: boolean }) {
  return (
    <View style={[styles.row, { gap: 8 * m.s }]}>
      {headline(stats).map((item) => (
        <View
          key={item.label}
          style={[
            styles.tile,
            {
              borderRadius: 14 * m.s,
              paddingVertical: 8 * m.s,
              backgroundColor: light ? "rgba(18,8,51,0.09)" : colors.socket,
            },
          ]}
        >
          <Txt size={27 * m.s} color={light ? ink : colors.white}>
            {item.value}
          </Txt>
          <Txt size={13 * m.s} color={light ? colors.muted : colors.lilac}>
            {item.label}
          </Txt>
        </View>
      ))}
    </View>
  );
}

export function Finishes({ m, stats, light }: { m: Metrics; stats: PlayerStats; light?: boolean }) {
  const parts = [
    { label: t.profile.won, count: stats.wins, color: seatColors[0] },
    { label: t.profile.second, count: stats.secondPlaces, color: seatColors[2] },
    {
      label: t.profile.other,
      count: Math.max(0, stats.matches - stats.wins - stats.secondPlaces),
      color: colors.muted,
    },
  ];
  if (!stats.matches) return null;
  return (
    <View style={{ gap: 7 * m.s }}>
      <Txt size={16 * m.s} color={light ? ink : colors.lilac}>
        {t.profile.finishes}
      </Txt>
      <View style={[styles.row, { height: 18 * m.s, gap: 3 * m.s }]}>
        {parts.map(
          (part) =>
            part.count > 0 && (
              <View
                key={part.label}
                style={{
                  flexGrow: part.count,
                  minWidth: 10 * m.s,
                  borderRadius: 6 * m.s,
                  backgroundColor: part.color,
                }}
              />
            ),
        )}
      </View>
      <View style={[styles.row, { gap: 14 * m.s }]}>
        {parts.map((part) => (
          <View key={part.label} style={[styles.key, { gap: 6 * m.s }]}>
            <View
              style={{
                width: 11 * m.s,
                height: 11 * m.s,
                borderRadius: 4 * m.s,
                backgroundColor: part.color,
              }}
            />
            <Txt size={14 * m.s} color={light ? ink : colors.white}>
              {`${part.label} ${part.count}`}
            </Txt>
          </View>
        ))}
      </View>
    </View>
  );
}

export function Rows({ m, stats, light }: { m: Metrics; stats: PlayerStats; light?: boolean }) {
  return (
    <View style={{ gap: 2 * m.s }}>
      {details(stats).map((item) => (
        <View key={item.label} style={[styles.line, { minHeight: 30 * m.s, gap: 10 * m.s }]}>
          <Txt size={16 * m.s} color={light ? ink : colors.lilac} style={styles.label}>
            {item.label}
          </Txt>
          <Txt size={19 * m.s} color={light ? ink : colors.white}>
            {item.value}
          </Txt>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row" },
  key: { flexDirection: "row", alignItems: "center" },
  tile: { flex: 1, alignItems: "center" },
  line: { flexDirection: "row", alignItems: "center" },
  label: { flex: 1 },
});
