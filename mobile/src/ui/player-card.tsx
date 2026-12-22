import { Image, StyleSheet, View } from "react-native";
import { sprites } from "../match/sprites";
import { colors, ink, seatColors, smooth } from "../theme";
import { portrait } from "./badge";
import { Burst } from "./burst";
import { Txt } from "./text";

function Corner({ unit, level }: { unit: number; level: number }) {
  return (
    <View style={styles.corner}>
      <Txt size={34 * unit} color={ink} style={{ lineHeight: 36 * unit }}>
        {level}
      </Txt>
      <Image source={{ uri: sprites.coin }} style={{ width: 26 * unit, height: 26 * unit }} />
    </View>
  );
}

export function PlayerCard({ width, level }: { width: number; level?: number }) {
  const unit = width / 220;
  const height = 308 * unit;
  const face = 124 * unit;
  const radius = 20 * unit;
  return (
    <View style={[styles.card, { width, height: height + 9 * unit }]}>
      <View style={[styles.fill, styles.ink, smooth, { top: 9 * unit, borderRadius: radius }]} />
      <View style={[styles.ink, smooth, { height, padding: 5 * unit, borderRadius: radius }]}>
        <View style={[styles.paper, smooth, { borderRadius: radius - 5 * unit }]}>
          <View style={styles.behind}>
            <Burst size={214 * unit} color={colors.glow} />
          </View>
          <View style={[styles.ink, smooth, { padding: 5 * unit, borderRadius: face * 0.29 }]}>
            <View
              style={[
                styles.field,
                smooth,
                { width: face, height: face, borderRadius: face * 0.25, padding: 4 * unit },
              ]}
            >
              <Image source={portrait()} style={styles.picture} />
            </View>
          </View>
          {level !== undefined && (
            <>
              <View style={[styles.start, { left: 11 * unit, top: 8 * unit }]}>
                <Corner unit={unit} level={level} />
              </View>
              <View style={[styles.end, { right: 11 * unit, bottom: 8 * unit }]}>
                <Corner unit={unit} level={level} />
              </View>
            </>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { transform: [{ rotate: "-3deg" }] },
  fill: { ...StyleSheet.absoluteFill },
  ink: { backgroundColor: ink },
  paper: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.paper,
  },
  behind: { position: "absolute" },
  field: { backgroundColor: seatColors[0] },
  picture: { flex: 1, width: "100%" },
  corner: { alignItems: "center" },
  start: { position: "absolute" },
  end: { position: "absolute", transform: [{ rotate: "180deg" }] },
});
