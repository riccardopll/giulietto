import {
  Canvas,
  Group,
  Path,
  RadialGradient,
  Rect,
  usePathValue,
  vec,
} from "@shopify/react-native-skia";
import { memo, useMemo } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { colors, font, ink, seatColors } from "../theme";
import type { Fx } from "./fx";
import type { Geometry } from "./layout";
import { popIn } from "./pop";
import { sprites } from "./sprites";

const FLAKES = Array.from({ length: 44 }, (_, index) => ({
  x: ((index * 173) % 101) / 101,
  y: ((index * 67) % 97) / 97,
  speed: 90 + ((index * 41) % 110),
  sway: 12 + ((index * 13) % 22),
  spin: 2 + ((index * 7) % 5),
  size: 6 + ((index * 11) % 6),
  tint: index % 4,
}));

function Confetti({ g, fx, tint }: { g: Geometry; fx: Fx; tint: number }) {
  const { clock } = fx;
  const { width, height } = g;
  const flakes = useMemo(() => FLAKES.filter((flake) => flake.tint === tint), [tint]);
  const path = usePathValue((shape) => {
    "worklet";
    const time = clock.value;
    const span = height + 60;
    for (const flake of flakes) {
      const y = ((flake.y * span + time * flake.speed) % span) - 30;
      const x = flake.x * width + Math.sin(time * 1.4 + flake.y * 9) * flake.sway;
      const angle = time * flake.spin + flake.x * 6;
      const wide = flake.size * Math.cos(angle);
      const tall = flake.size * 0.55;
      const lean = Math.sin(angle) * 3;
      shape
        .moveTo(x - wide, y - tall + lean)
        .lineTo(x + wide, y - tall - lean)
        .lineTo(x + wide, y + tall - lean)
        .lineTo(x - wide, y + tall + lean)
        .close();
    }
  });
  return <Path path={path} color={seatColors[tint]} />;
}

export const Finale = memo(function Finale({
  g,
  fx,
  name,
  color,
  mine,
  onAgain,
}: {
  g: Geometry;
  fx: Fx;
  name: string;
  color: string;
  mine: boolean;
  onAgain: () => void;
}) {
  const { clock } = fx;
  const pressed = useSharedValue(0);
  const rays = useMemo(() => {
    let path = "";
    const reach = g.height;
    for (let index = 0; index < 10; index++) {
      const from = (index * Math.PI) / 5;
      const to = from + Math.PI / 10;
      path += `M0 0L${Math.cos(from) * reach} ${Math.sin(from) * reach}L${Math.cos(to) * reach} ${Math.sin(to) * reach}Z`;
    }
    return path;
  }, [g.height]);
  const badge = 150 * g.u;
  const middle = g.cy + 6 * g.u;
  const star = useMemo(() => {
    let path = "";
    for (let index = 0; index < 28; index++) {
      const angle = (index * Math.PI) / 14;
      const reach = (index % 2 ? 112 : 142) * g.u;
      path += `${index ? "L" : "M"}${Math.cos(angle) * reach} ${Math.sin(angle) * reach}`;
    }
    return `${path}Z`;
  }, [g.u]);
  const spin = useDerivedValue(() => [
    { translateX: g.cx },
    { translateY: middle },
    { rotate: clock.value * 0.25 },
  ]);
  const turn = useDerivedValue(() => [
    { translateX: g.cx },
    { translateY: middle },
    { rotate: -clock.value * 0.5 },
    { scale: 1 + 0.04 * Math.sin(clock.value * 5) },
  ]);
  const drop = useDerivedValue(() => [
    { translateX: g.cx },
    { translateY: middle + 9 * g.u },
    { rotate: -clock.value * 0.5 },
    { scale: 1 + 0.04 * Math.sin(clock.value * 5) },
  ]);
  const face = useAnimatedStyle(() => ({ transform: [{ translateY: pressed.value * 7 }] }));
  const wide = 252 * g.u;
  const tall = 70 * g.u;

  return (
    <Animated.View entering={FadeIn.duration(260)} style={styles.fill}>
      <Canvas style={styles.fill} pointerEvents="none">
        <Rect x={0} y={0} width={g.width} height={g.height}>
          <RadialGradient
            c={vec(g.cx, middle)}
            r={g.height * 0.62}
            colors={[colors.floorLight, colors.violet, colors.dusk, colors.night]}
            positions={[0, 0.3, 0.62, 1]}
          />
        </Rect>
        <Group transform={spin}>
          <Path path={rays} color={colors.white} opacity={0.07} />
        </Group>
        <Group transform={drop}>
          <Path path={star} color={ink} />
          <Path path={star} style="stroke" strokeWidth={9 * g.u} strokeJoin="round" color={ink} />
        </Group>
        <Group transform={turn}>
          <Path path={star} color={color} />
          <Path path={star} style="stroke" strokeWidth={7 * g.u} strokeJoin="round" color={ink} />
        </Group>
        {[0, 1, 2, 3].map((tint) => (
          <Confetti key={tint} g={g} fx={fx} tint={tint} />
        ))}
      </Canvas>
      <Animated.View
        entering={popIn(120)}
        style={[styles.abs, { left: g.cx - badge / 2, top: middle - badge / 2 }]}
      >
        <View
          style={[
            styles.shade,
            { top: 12 * g.u, width: badge, height: badge, borderRadius: badge * 0.3 },
          ]}
        />
        <View
          style={[
            styles.badge,
            {
              width: badge,
              height: badge,
              borderRadius: badge * 0.3,
              backgroundColor: colors.violet,
            },
          ]}
        >
          <Image
            source={{ uri: sprites.avatar }}
            style={[styles.avatar, { borderRadius: badge * 0.2 }]}
          />
        </View>
      </Animated.View>
      <Animated.View
        entering={popIn(420)}
        style={[
          styles.abs,
          {
            left: g.cx - 62 * g.u,
            top: middle - badge / 2 - 92 * g.u,
            width: 124 * g.u,
            height: 124 * g.u,
          },
        ]}
      >
        <Image source={{ uri: sprites.crown }} style={styles.crown} />
      </Animated.View>
      <Animated.View
        entering={popIn(560)}
        style={[styles.abs, styles.title, { top: middle + 150 * g.u }]}
      >
        <Text
          style={[styles.titleText, { fontSize: 50 * g.u, color }]}
          numberOfLines={1}
          adjustsFontSizeToFit
          allowFontScaling={false}
        >
          {mine ? "YOU WIN!" : `${name.toUpperCase()} WINS!`}
        </Text>
      </Animated.View>
      <Animated.View
        entering={popIn(900)}
        style={[
          styles.abs,
          { left: g.cx - wide / 2, top: g.buttonY + 50 * g.u, width: wide, height: tall },
        ]}
      >
        <View
          style={[styles.shade, { top: 9, width: wide, height: tall, borderRadius: tall * 0.36 }]}
        />
        <Animated.View style={[styles.button, { borderRadius: tall * 0.36 }, face]}>
          <Pressable
            style={styles.press}
            onPressIn={() => {
              pressed.set(withTiming(1, { duration: 50 }));
            }}
            onPressOut={() => {
              pressed.set(withSpring(0, { duration: 260, dampingRatio: 0.5 }));
            }}
            onPress={onAgain}
            accessibilityRole="button"
            accessibilityLabel="Play again"
          >
            <Text style={[styles.buttonText, { fontSize: 32 * g.u }]} allowFontScaling={false}>
              PLAY AGAIN
            </Text>
          </Pressable>
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  abs: { position: "absolute" },
  fill: { position: "absolute", left: 0, top: 0, right: 0, bottom: 0 },
  shade: { position: "absolute", backgroundColor: ink },
  badge: { borderWidth: 7, borderColor: ink, padding: 6 },
  avatar: { flex: 1, width: "100%" },
  crown: { flex: 1, width: "100%", transform: [{ rotate: "-8deg" }] },
  title: { left: 20, right: 20, alignItems: "center" },
  titleText: {
    fontFamily: font,
    textShadowColor: ink,
    textShadowOffset: { width: 0, height: 5 },
    textShadowRadius: 0.01,
  },
  button: { flex: 1, borderWidth: 5, borderColor: ink, backgroundColor: seatColors[0] },
  press: { flex: 1, alignItems: "center", justifyContent: "center" },
  buttonText: { fontFamily: font, color: ink },
});
