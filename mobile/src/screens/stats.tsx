import { useEffect } from "react";
import { Image, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { winRate, type PlayerStats } from "../../../src/shared/player-stats";
import { cardFaces } from "../assets";
import { sprites } from "../match/sprites";
import { formatDecimal, t } from "../strings";
import { colors, ink, seatColors, smooth, surface, textSize } from "../theme";
import { box } from "../ui/box";
import { CardFace } from "../ui/card-face";
import type { Metrics } from "../ui/metrics";
import { Panel } from "../ui/panel";
import { Txt } from "../ui/text";

const ACE_OF_COINS = 31;
const SPLIT = 3;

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

function Slice({
  count,
  color,
  left,
  right,
  drawn,
}: {
  count: number;
  color: string;
  left: number;
  right: number;
  drawn: SharedValue<number>;
}) {
  const grow = useAnimatedStyle(() => ({ flexGrow: count * drawn.value }));
  const shape = {
    marginLeft: left ? 0 : SPLIT,
    backgroundColor: color,
    borderTopLeftRadius: left,
    borderBottomLeftRadius: left,
    borderTopRightRadius: right,
    borderBottomRightRadius: right,
  };
  return <Animated.View style={[smooth, shape, grow]} />;
}

export function Finishes({ m, stats }: { m: Metrics; stats: PlayerStats }) {
  const parts = finishes(stats);
  const shown = parts.filter(({ count }) => count > 0);
  const total = Math.max(1, stats.matches);
  const end = 15 * m.s - 4;
  const drawn = useSharedValue(0);
  const rest = useAnimatedStyle(() => ({ flexGrow: total * (1 - drawn.value) }));
  useEffect(() => {
    drawn.set(withDelay(120, withTiming(1, { duration: 620, easing: Easing.out(Easing.cubic) })));
  }, [drawn]);
  return (
    <View style={{ gap: 13 * m.s }}>
      <View style={[box.row, styles.rate, { gap: 8 * m.s }]}>
        <Txt size={textSize.display * m.s}>{`${winRate(stats)}%`}</Txt>
        <Txt size={textSize.body * m.s} color={colors.lilac}>
          {t.profile.winRate}
        </Txt>
      </View>
      <View style={[styles.bar, { height: 30 * m.s, borderRadius: 15 * m.s }]}>
        <View style={[styles.slices, { borderRadius: end }]}>
          {shown.map(({ color, count }, index) => (
            <Slice
              key={color}
              color={color}
              count={count}
              drawn={drawn}
              left={index === 0 ? end : 0}
              right={index === shown.length - 1 ? end : 0}
            />
          ))}
          <Animated.View style={rest} />
        </View>
      </View>
      <View style={[box.row, styles.keys]}>
        {parts.map((part) => (
          <View key={part.color} style={[box.row, { gap: 7 * m.s }]}>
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
            <Txt size={textSize.number * m.s}>{part.count}</Txt>
            <Txt size={textSize.note * m.s} color={colors.lilac}>
              {part.label}
            </Txt>
          </View>
        ))}
      </View>
    </View>
  );
}

function Tile({
  m,
  color,
  icon,
  value,
  label,
}: {
  m: Metrics;
  color: string;
  icon: string;
  value: string;
  label: string;
}) {
  return (
    <Panel
      color={color}
      {...surface("row", m.s)}
      inner={{ justifyContent: "center", height: 66 * m.s, paddingHorizontal: 13 * m.s }}
    >
      <Image
        source={{ uri: icon }}
        style={[box.abs, { top: 5 * m.s, right: 8 * m.s, width: 38 * m.s, height: 38 * m.s }]}
      />
      <Txt size={textSize.heading * m.s} color={ink}>
        {value}
      </Txt>
      <Txt size={textSize.caption * m.s} color={ink} numberOfLines={1} adjustsFontSizeToFit>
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
    <View style={[box.row, { gap }]}>
      <Panel
        color={seatColors[1]}
        {...surface("row", m.s)}
        style={box.grow}
        inner={{ height: 66 * m.s * 2 + gap + 11 * m.s, padding: 13 * m.s }}
      >
        <View style={[styles.card, { right: (tight ? 18 : 20) * m.s }]}>
          <CardFace face={cardFaces[ACE_OF_COINS]} width={(tight ? 60 : 76) * m.s} />
        </View>
        <Txt
          size={textSize.display * m.s}
          color={ink}
          numberOfLines={1}
          adjustsFontSizeToFit
          style={{ width: text }}
        >
          {stats.acesOfCoinsPlayed ?? 0}
        </Txt>
        <Txt
          size={textSize.caption * m.s}
          color={ink}
          style={{ width: text, lineHeight: 17 * m.s }}
        >
          {t.profile.acesPlayed}
        </Txt>
      </Panel>
      <View style={[box.grow, { gap }]}>
        <Tile
          m={m}
          color={seatColors[2]}
          icon={sprites.deck}
          value={`${stats.matches}`}
          label={t.profile.matches}
        />
        <Tile
          m={m}
          color={seatColors[3]}
          icon={sprites.clock}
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
  rate: { alignItems: "baseline" },
  bar: { padding: 4, backgroundColor: ink },
  slices: { flex: 1, flexDirection: "row", backgroundColor: colors.dusk },
  keys: { justifyContent: "space-between" },
  key: { padding: 2.5, backgroundColor: ink },
  card: {
    position: "absolute",
    top: 0,
    bottom: 0,
    justifyContent: "center",
    transform: [{ rotate: "12deg" }],
  },
});
