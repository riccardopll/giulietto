import { StyleSheet, TextInput, View, type TextInputProps } from "react-native";
import { colors, fade, font, ink } from "../theme";

export function Field({
  height,
  size = height * 0.42,
  ...props
}: TextInputProps & { height: number; size?: number }) {
  const rim = Math.max(3, Math.min(5, height * 0.085));
  return (
    <View style={[styles.rim, { height, borderRadius: height * 0.3, padding: rim }]}>
      <View style={[styles.frame, { borderRadius: height * 0.3 - rim }]}>
        <View style={[styles.inset, { height: rim }]} />
        <TextInput
          allowFontScaling={false}
          autoCorrect={false}
          spellCheck={false}
          autoComplete="off"
          placeholderTextColor={colors.muted}
          selectionColor={colors.violet}
          keyboardAppearance="dark"
          {...props}
          style={[styles.input, { fontSize: size, paddingHorizontal: height * 0.3 }]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  rim: { backgroundColor: ink },
  frame: { flex: 1, backgroundColor: colors.paper },
  inset: { position: "absolute", left: 0, right: 0, top: 0, backgroundColor: fade(ink, 0.14) },
  input: { flex: 1, fontFamily: font, color: ink, paddingVertical: 0 },
});
