import { Image, StyleSheet, View } from "react-native";
import { sprites } from "../match/sprites";

export function Hearts({
  lives,
  slots = lives,
  size,
}: {
  lives: number;
  slots?: number;
  size: number;
}) {
  return (
    <View style={styles.row}>
      {Array.from({ length: slots }, (_, index) => (
        <Image
          key={index}
          source={{ uri: index < lives ? sprites.heart : sprites.socket }}
          style={{ width: size, height: size, marginLeft: index ? -size * 0.14 : 0 }}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: "row", alignItems: "center" } });
