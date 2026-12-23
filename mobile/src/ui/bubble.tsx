import type { ReactNode } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { colors, ink } from "../theme";
import { Panel } from "./panel";

const RIM = 4;

export function Bubble({
  u,
  tail,
  up = false,
  inner,
  children,
}: {
  u: number;
  tail: number;
  up?: boolean;
  inner?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const size = 24 * u;
  const drop = 4 * u;
  const place = (left: number) => [
    styles.point,
    { left: left - size / 2, width: size, height: size, borderRadius: 4 * u },
  ];
  return (
    <View>
      <View style={[place(tail), up ? { top: -7 * u } : { bottom: -7 * u }, styles.rim]} />
      <Panel color={colors.paper} radius={20 * u} drop={drop} rim={RIM} inner={inner}>
        <View
          style={[place(tail - RIM), up ? { top: -RIM } : { bottom: -RIM - drop }, styles.face]}
        />
        {children}
      </Panel>
    </View>
  );
}

const styles = StyleSheet.create({
  point: { position: "absolute", transform: [{ rotate: "45deg" }] },
  rim: { backgroundColor: ink },
  face: { backgroundColor: colors.paper },
});
