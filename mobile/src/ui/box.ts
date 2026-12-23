import { StyleSheet } from "react-native";

export const box = StyleSheet.create({
  abs: { position: "absolute" },
  grow: { flex: 1 },
  row: { flexDirection: "row", alignItems: "center" },
  column: { alignItems: "center" },
  middle: { alignItems: "center", justifyContent: "center" },
});
