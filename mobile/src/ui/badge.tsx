import { Image, StyleSheet, View, type ImageSourcePropType } from "react-native";
import { sprites } from "../match/sprites";
import { fade, ink, smooth } from "../theme";
import { box } from "./box";

export function portrait(bot?: boolean): ImageSourcePropType {
  return { uri: bot ? sprites.robot : sprites.avatar };
}

export function Badge({
  size,
  color,
  bot,
  offline = false,
  tilt = 0,
}: {
  size: number;
  color: string;
  bot?: boolean;
  offline?: boolean;
  tilt?: number;
}) {
  const unit = size / 66;
  const round = size * 0.3;
  const turn = { transform: [{ rotate: `${tilt}deg` }] };
  return (
    <View style={{ width: size, height: size + 6 * unit }}>
      <View
        style={[
          styles.shade,
          { top: 6 * unit, width: size, height: size, borderRadius: round },
          turn,
        ]}
      />
      <View
        style={[
          styles.frame,
          { width: size, height: size, borderRadius: round, padding: 4 * unit },
          turn,
        ]}
      >
        <View
          style={[
            box.grow,
            {
              borderRadius: round - 4 * unit,
              padding: 3 * unit,
              backgroundColor: offline ? fade(color, 0.4) : color,
            },
            tilt !== 0 && smooth,
          ]}
        >
          <Image
            source={offline ? { uri: sprites.unplugged } : portrait(bot)}
            style={styles.picture}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shade: { position: "absolute", left: 0, backgroundColor: ink },
  frame: { backgroundColor: ink },
  picture: { flex: 1, width: "100%" },
});
