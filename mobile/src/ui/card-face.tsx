import { Image, type ImageSourcePropType, StyleSheet, View } from "react-native";
import { colors, ink, smooth } from "../theme";
import { box } from "./box";

export function cardShape(width: number) {
  const thick = width / 118;
  return { thick, radius: width * 0.085, edge: 3 * thick, rim: Math.max(3, width * 0.035) };
}

export function CardFace({ face, width }: { face: ImageSourcePropType; width: number }) {
  const height = width * 1.6;
  const { thick, radius, edge, rim } = cardShape(width);
  return (
    <View style={{ width, height }}>
      <View
        style={[
          styles.shadow,
          {
            borderRadius: radius,
            transform: [{ translateX: 2 * thick }, { translateY: 6 * thick }, ...smooth.transform],
          },
        ]}
      />
      <View style={[cardStyles.edge, { padding: edge, borderRadius: radius }]}>
        <View style={[cardStyles.paper, { borderRadius: radius - edge }]}>
          <View style={[box.grow, { margin: rim }]}>
            <Image source={face} fadeDuration={0} style={styles.fill} />
          </View>
        </View>
      </View>
    </View>
  );
}

export const cardStyles = StyleSheet.create({
  edge: { flex: 1, backgroundColor: ink, ...smooth },
  paper: { flex: 1, backgroundColor: colors.paper, ...smooth },
});

const styles = StyleSheet.create({
  shadow: { ...StyleSheet.absoluteFill, backgroundColor: ink, opacity: 0.6 },
  fill: { width: "100%", height: "100%" },
});
