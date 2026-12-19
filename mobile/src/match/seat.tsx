import { useEffect } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import type { AvatarId } from "../../../src/shared/avatars";
import { avatarImages } from "../assets";
import { fonts, palette } from "../theme";
import { jolt, lightAt } from "./light";
import type { Geometry, Seat as Place } from "./layout";
import type { Sprites } from "./sprites";

const ARRIVE = { mass: 0.8, stiffness: 150, damping: 17 };
const BOUNCE = { mass: 0.5, stiffness: 300, damping: 9 };

type Props = {
  place: Place;
  g: Geometry;
  sprites: Sprites;
  name: string;
  avatar: AvatarId;
  index: number;
  shown: boolean;
  active: boolean;
  won: boolean;
  hurt: boolean;
  out: boolean;
};

export function Seat({
  place,
  g,
  sprites,
  name,
  avatar,
  index,
  shown,
  active,
  won,
  hurt,
  out,
}: Props) {
  const { portrait, plate, entry } = place;
  const arrive = useSharedValue(0);
  const pulse = useSharedValue(0);
  const grow = useSharedValue(1);
  const gone = useSharedValue(0);
  const shake = useSharedValue(0);
  const light = lightAt(portrait.x, portrait.y, g.centre.x, g.centre.y, g.width);
  const dark = Math.min(0.6, Math.max(0, 0.9 - light * 1.25) * 0.8);
  const from = { x: (entry.x - portrait.x) * 0.9, y: (entry.y - portrait.y) * 0.9 };

  useEffect(() => {
    arrive.set(shown ? withDelay(index * 110, withSpring(1, ARRIVE)) : 0);
  }, [arrive, shown, index]);

  useEffect(() => {
    pulse.set(
      active
        ? withRepeat(
            withSequence(withTiming(1, { duration: 620 }), withTiming(0.45, { duration: 620 })),
            -1,
          )
        : withTiming(0, { duration: 260 }),
    );
    grow.set(
      won
        ? withSequence(withTiming(1.24, { duration: 120 }), withSpring(1, BOUNCE))
        : withSpring(active ? 1.07 : 1, BOUNCE),
    );
    gone.set(withDelay(out ? 900 : 0, withTiming(out ? 1 : 0, { duration: 500 })));
  }, [pulse, grow, gone, active, won, out]);

  useEffect(() => {
    if (!hurt) return;
    shake.set(
      withDelay(
        120,
        withSequence(
          withTiming(-7, { duration: 55 }),
          withTiming(6, { duration: 70 }),
          withTiming(-4, { duration: 70 }),
          withTiming(3, { duration: 70 }),
          withSpring(0, BOUNCE),
        ),
      ),
    );
  }, [shake, hurt]);

  const outer = useAnimatedStyle(() => {
    const bump = jolt(portrait.x, portrait.y);
    return {
      transform: [
        { translateX: from.x * (1 - arrive.value) + bump.x + shake.value },
        { translateY: from.y * (1 - arrive.value) + bump.y },
      ],
    };
  });
  const medal = useAnimatedStyle(() => ({
    transform: [{ scale: grow.value * (1 - 0.08 * gone.value) }],
  }));
  const glow = useAnimatedStyle(() => ({ opacity: pulse.value }));
  const veil = useAnimatedStyle(() => ({ opacity: Math.max(dark, gone.value * 0.78) }));
  const size = portrait.size;
  const inner = size * 0.76;

  return (
    <Animated.View style={[styles.seat, outer]} pointerEvents="none">
      <Animated.Image
        source={sprites.aura}
        style={[
          styles.abs,
          {
            left: portrait.x - size * 0.84,
            top: portrait.y - size * 0.84,
            width: size * 1.68,
            height: size * 1.68,
          },
          glow,
        ]}
      />
      <Animated.View
        style={[
          styles.abs,
          { left: portrait.x - size / 2, top: portrait.y - size / 2, width: size, height: size },
          medal,
        ]}
      >
        <View
          style={[
            styles.caster,
            { left: size * 0.06, top: size * 0.08, width: size * 0.88, height: size * 0.88 },
          ]}
        />
        <Image
          source={avatarImages[avatar]}
          style={[
            styles.abs,
            {
              left: (size - inner) / 2,
              top: (size - inner) / 2,
              width: inner,
              height: inner,
              borderRadius: inner,
            },
          ]}
        />
        <Image source={sprites.frame} style={[styles.abs, { width: size, height: size }]} />
        <Animated.Image
          source={sprites.shade}
          style={[
            styles.abs,
            { left: size * 0.04, top: size * 0.04, width: size * 0.92, height: size * 0.92 },
            veil,
          ]}
        />
      </Animated.View>
      {plate && (
        <View
          style={[
            styles.abs,
            styles.plate,
            {
              left: plate.x - 42 * g.u,
              top: plate.y - 11.5 * g.u,
              width: 84 * g.u,
              height: 23 * g.u,
            },
          ]}
        >
          <View
            style={[
              styles.slab,
              { left: 2 * g.u, top: 3 * g.u, width: 80 * g.u, height: 18 * g.u },
            ]}
          />
          <Image
            source={sprites.plate}
            style={[styles.abs, { width: 84 * g.u, height: 23 * g.u }]}
          />
          <Text
            style={[styles.name, { fontSize: 10.5 * g.u, width: 62 * g.u, marginTop: -2.5 * g.u }]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.6}
          >
            {name.toUpperCase()}
          </Text>
          <Animated.View
            style={[styles.abs, styles.veil, { width: 84 * g.u, height: 21 * g.u }, veil]}
          />
        </View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  seat: { position: "absolute", left: 0, top: 0, zIndex: 20 },
  abs: { position: "absolute", left: 0, top: 0 },
  caster: {
    position: "absolute",
    borderRadius: 999,
    backgroundColor: "#2a1a08",
    shadowColor: "#000",
    shadowOpacity: 0.75,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 3 },
  },
  plate: { alignItems: "center", justifyContent: "center" },
  slab: {
    position: "absolute",
    borderRadius: 3,
    backgroundColor: "#2a1a08",
    shadowColor: "#000",
    shadowOpacity: 0.75,
    shadowRadius: 2.5,
    shadowOffset: { width: 0, height: 2 },
  },
  name: {
    fontFamily: fonts.plate,
    color: palette.engraved,
    textAlign: "center",
    letterSpacing: 0.8,
    textShadowColor: "rgba(255, 244, 196, 0.75)",
    textShadowOffset: { width: 0, height: 0.8 },
    textShadowRadius: 0.5,
  },
  veil: { backgroundColor: "#090402", borderRadius: 3 },
});
