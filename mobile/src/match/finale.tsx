import { memo, useEffect, useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  ZoomIn,
  ZoomOut,
  type SharedValue,
} from "react-native-reanimated";
import type { AvatarId } from "../../../src/shared/avatars";
import { colors, fonts } from "../theme";
import { Confetti, type Shower } from "./effects";
import type { Geometry } from "./geometry";
import { SPRITE, type Sprite, type Sprites } from "./sprites";

function Medal({
  sprite,
  x,
  y,
  size,
  delay,
  clock,
  label,
  onPress,
}: {
  sprite: Sprite;
  x: number;
  y: number;
  size: number;
  delay: number;
  clock: SharedValue<number>;
  label: string;
  onPress: () => void;
}) {
  const press = useSharedValue(0);
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateY: Math.sin(clock.value * 2.6 + delay) * 3 },
      { scale: 1 - press.value * 0.1 },
    ],
  }));
  return (
    <Animated.View
      entering={ZoomIn.springify(560).dampingRatio(0.45).delay(delay)}
      exiting={ZoomOut.duration(160)}
      style={[styles.abs, { left: x - size / 2, top: y - size / 2, width: size, height: size }]}
    >
      <Animated.View style={style}>
        <Pressable
          onPressIn={() => press.set(withTiming(1, { duration: 60 }))}
          onPressOut={() => press.set(withTiming(0, { duration: 160 }))}
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={label}
        >
          <Image source={{ uri: sprite.uri }} style={{ width: size, height: size }} />
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
}

export function Scrim({ onPress }: { onPress?: () => void }) {
  return (
    <Animated.View
      entering={FadeIn.duration(220)}
      exiting={FadeOut.duration(220)}
      style={[StyleSheet.absoluteFill, styles.scrim]}
    >
      <Pressable style={StyleSheet.absoluteFill} onPress={onPress} disabled={!onPress} />
    </Animated.View>
  );
}

export function AceChoice({
  g,
  sprites,
  clock,
  onPick,
}: {
  g: Geometry;
  sprites: Sprites;
  clock: SharedValue<number>;
  onPick: (mode: "high" | "low") => void;
}) {
  const size = SPRITE.medal * g.u;
  const reach = g.cardW * 0.54 + size * 0.5 + 10 * g.u;
  const y = g.cy - 4 * g.u;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Medal
        sprite={sprites.low}
        x={g.cx - reach}
        y={y}
        size={size}
        delay={140}
        clock={clock}
        label="Play the ace low"
        onPress={() => onPick("low")}
      />
      <Medal
        sprite={sprites.high}
        x={g.cx + reach}
        y={y}
        size={size}
        delay={220}
        clock={clock}
        label="Play the ace high"
        onPress={() => onPick("high")}
      />
    </View>
  );
}

export const Finale = memo(function Finale({
  g,
  sprites,
  name,
  avatar,
  onAgain,
}: {
  g: Geometry;
  sprites: Sprites;
  name: string;
  avatar: AvatarId;
  onAgain: () => void;
}) {
  const [showers, setShowers] = useState<Shower[]>([]);
  const press = useSharedValue(0);

  useEffect(() => {
    let count = 0;
    const rain = () => {
      const id = `finale:${count++}`;
      setShowers((current) => [
        ...current.slice(-2),
        {
          id,
          x: g.cx,
          y: g.height * 0.16,
          spread: g.width * 0.9,
          fall: g.height * 0.62,
          count: 30,
        },
      ]);
    };
    const first = setTimeout(rain, 250);
    const timer = setInterval(rain, 1150);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [g]);

  const button = useAnimatedStyle(() => ({ transform: [{ scale: 1 - press.value * 0.06 }] }));
  const portrait = sprites.portraits[avatar];
  const scale = 1.5;
  const top = g.height * 0.2;
  const halo = SPRITE.haloPad;

  return (
    <View style={StyleSheet.absoluteFill}>
      <Scrim />
      <Animated.View
        entering={ZoomIn.springify(520).dampingRatio(0.5).delay(250)}
        style={[styles.centre, { top, height: portrait.height * scale }]}
      >
        <Image
          source={{ uri: sprites.halo.uri }}
          style={{
            position: "absolute",
            width: (g.frameW + halo * 2) * scale * 1.1,
            height: (g.frameH + halo * 2) * scale * 1.1,
          }}
        />
        <Image
          source={{ uri: portrait.uri }}
          style={{ width: portrait.width * scale, height: portrait.height * scale }}
        />
        <Image
          source={{ uri: sprites.laurel.uri }}
          style={{ position: "absolute", bottom: -22, width: 96 * 2.1, height: 78 * 2.1 }}
        />
      </Animated.View>
      <Animated.View
        entering={FadeInDown.duration(500).delay(650)}
        style={[styles.centre, { top: top + portrait.height * scale + 18 }]}
      >
        <Text style={styles.name} allowFontScaling={false} numberOfLines={1}>
          {name}
        </Text>
        <Text style={styles.caption} allowFontScaling={false}>
          WINS THE MATCH
        </Text>
      </Animated.View>
      {showers.map((shower) => (
        <Confetti key={shower.id} shower={shower} sprites={sprites} />
      ))}
      <Animated.View
        entering={ZoomIn.springify(480).dampingRatio(0.55).delay(1300)}
        style={[styles.centre, { top: g.height * 0.7 }]}
      >
        <Animated.View style={button}>
          <Pressable
            onPressIn={() => press.set(withTiming(1, { duration: 60 }))}
            onPressOut={() => press.set(withTiming(0, { duration: 160 }))}
            onPress={onAgain}
            accessibilityRole="button"
            style={styles.again}
          >
            <Image source={{ uri: sprites.button.uri }} style={styles.plate} />
            <Text style={styles.againText} allowFontScaling={false}>
              PLAY AGAIN
            </Text>
          </Pressable>
        </Animated.View>
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  abs: { position: "absolute" },
  scrim: { backgroundColor: "rgba(7,3,10,0.66)" },
  centre: {
    position: "absolute",
    left: 0,
    right: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  name: {
    fontFamily: fonts.italic,
    fontSize: 46,
    color: colors.goldLit,
    textShadowColor: "rgba(0,0,0,0.9)",
    textShadowOffset: { width: 0, height: 3 },
    textShadowRadius: 6,
  },
  caption: {
    marginTop: 4,
    fontFamily: fonts.caps,
    fontSize: 14,
    letterSpacing: 5,
    color: colors.gold,
  },
  again: {
    width: SPRITE.button.width + SPRITE.button.pad * 2,
    height: SPRITE.button.height + SPRITE.button.pad * 2,
    alignItems: "center",
    justifyContent: "center",
  },
  plate: { position: "absolute", left: 0, top: 0, width: "100%", height: "100%" },
  againText: { fontFamily: fonts.caps, fontSize: 19, letterSpacing: 4, color: "#4a0812" },
});
