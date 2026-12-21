import { Image, StyleSheet, View, type ImageSourcePropType } from "react-native";
import { isAvatar } from "../../../src/shared/avatars";
import { avatarImages } from "../assets";
import { sprites } from "../match/sprites";
import { ink } from "../theme";

export function portrait(avatar?: string | null, bot?: boolean): ImageSourcePropType {
  return bot
    ? { uri: sprites.robot }
    : isAvatar(avatar)
      ? avatarImages[avatar]
      : { uri: sprites.avatar };
}

export function Badge({
  size,
  color,
  avatar,
  bot,
  tilt = 0,
  dim = false,
}: {
  size: number;
  color: string;
  avatar?: string | null;
  bot?: boolean;
  tilt?: number;
  dim?: boolean;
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
            styles.face,
            { borderRadius: round - 4 * unit, padding: 3 * unit, backgroundColor: color },
          ]}
        >
          <Image
            source={portrait(avatar, bot)}
            style={[styles.picture, { borderRadius: size * 0.2, opacity: dim ? 0.4 : 1 }]}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shade: { position: "absolute", left: 0, backgroundColor: ink },
  frame: { backgroundColor: ink },
  face: { flex: 1 },
  picture: { flex: 1, width: "100%" },
});
