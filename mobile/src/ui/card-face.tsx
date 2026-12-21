import { Image, StyleSheet, View } from "react-native";
import { useFace } from "../match/faces";
import { colors, ink } from "../theme";

export function CardFace({ card, width }: { card: number; width: number }) {
  const picture = useFace(card);
  const height = width * 1.6;
  const thick = width / 118;
  const radius = width * 0.085;
  const edge = 3 * thick;
  const rim = Math.max(3, width * 0.035);
  return (
    <View style={{ width, height }}>
      <View
        style={[
          styles.shadow,
          {
            borderRadius: radius,
            transform: [{ translateX: 2 * thick }, { translateY: 6 * thick }],
          },
        ]}
      />
      <View style={[styles.edge, { padding: edge, borderRadius: radius }]}>
        <View style={[styles.paper, { borderRadius: radius - edge }]}>
          <View style={[styles.art, { margin: rim, borderRadius: radius - rim }]}>
            {picture && <Image source={{ uri: picture }} style={styles.fill} />}
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shadow: { ...StyleSheet.absoluteFill, backgroundColor: ink, opacity: 0.6 },
  edge: { flex: 1, backgroundColor: ink },
  paper: { flex: 1, overflow: "hidden", backgroundColor: colors.paper },
  art: { flex: 1, overflow: "hidden", backgroundColor: colors.paper },
  fill: { width: "100%", height: "100%" },
});
