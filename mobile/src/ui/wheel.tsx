import * as Haptics from "expo-haptics";
import { memo, useEffect, useMemo } from "react";
import { StyleSheet, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  cancelAnimation,
  Easing,
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withDecay,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { wheelFaces } from "../assets";
import { ambient, isCalm } from "../clock";
import { box } from "./box";
import { CardFace } from "./card-face";

const STEP = 360 / wheelFaces.length;
const DRIFT = 1.6;
const HIDE = 70;

function Spoke({
  index,
  spin,
  open,
  card,
  radius,
}: {
  index: number;
  spin: SharedValue<number>;
  open: SharedValue<number>;
  card: number;
  radius: number;
}) {
  const lap = useDerivedValue(() => Math.floor((index * STEP + spin.value + 180) / 360));
  const shown = useDerivedValue(() =>
    Math.abs(index * STEP + spin.value - lap.value * 360) < HIDE ? 1 : 0,
  );
  const place = useAnimatedStyle(() => ({
    opacity: shown.value,
    zIndex: index - lap.value * wheelFaces.length,
    transform: [
      { rotate: `${(index * STEP - lap.value * 360) * open.value}deg` },
      { translateY: -radius * (0.55 + 0.45 * open.value) },
    ],
  }));
  return (
    <Animated.View style={[box.abs, { left: -card / 2, top: -card * 0.8 }, place]}>
      <CardFace face={wheelFaces[index]} width={card} />
    </Animated.View>
  );
}

function tick() {
  void Haptics.selectionAsync();
}

export const Wheel = memo(function Wheel({
  card,
  radius,
  sink,
  intro,
}: {
  card: number;
  radius: number;
  sink: number;
  intro: boolean;
}) {
  const turn = useSharedValue(0);
  const open = useSharedValue(intro && !isCalm() ? 0 : 1);
  const spin = useDerivedValue(() => turn.value + ambient.value * DRIFT);
  const hub = useAnimatedStyle(() => ({
    transform: [{ rotate: `${spin.value * open.value}deg` }],
  }));
  useEffect(() => {
    open.set(withTiming(1, { duration: 900, easing: Easing.out(Easing.back(0.6)) }));
  }, [open]);
  useAnimatedReaction(
    () => Math.round(turn.value / STEP),
    (now, before) => {
      if (before !== null && now !== before) runOnJS(tick)();
    },
  );
  const pan = useMemo(() => {
    const degrees = 180 / Math.PI / radius;
    return Gesture.Pan()
      .activeOffsetX([-6, 6])
      .onStart(() => cancelAnimation(turn))
      .onChange((event) => {
        turn.set(turn.get() + event.changeX * degrees);
      })
      .onEnd((event) => {
        turn.set(withDecay({ velocity: event.velocityX * degrees, deceleration: 0.9965 }));
      });
  }, [radius, turn]);
  return (
    <GestureDetector gesture={pan}>
      <View style={StyleSheet.absoluteFill}>
        <Animated.View style={[styles.hub, { bottom: -sink }, hub]} pointerEvents="none">
          {wheelFaces.map((_, index) => (
            <Spoke key={index} index={index} spin={spin} open={open} card={card} radius={radius} />
          ))}
        </Animated.View>
      </View>
    </GestureDetector>
  );
});

const styles = StyleSheet.create({
  hub: { position: "absolute", left: "50%", width: 0, height: 0 },
});
