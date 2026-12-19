import {
  Canvas,
  Group,
  Oval,
  RadialGradient,
  Rect,
  Shader,
  Skia,
  vec,
} from "@shopify/react-native-skia";
import { memo, useEffect } from "react";
import { StyleSheet } from "react-native";
import {
  Easing,
  useDerivedValue,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import type { Geometry } from "./geometry";

export type Spot = { x: number; y: number; r: number; flat: number; power: number; snap?: boolean };

const beam = Skia.RuntimeEffect.Make(`
uniform float time;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
half4 main(vec2 p) {
  float w = mix(0.06, 1.0, p.y);
  float d = abs(p.x) / w;
  float edge = smoothstep(1.0, 0.2, d);
  float fall = mix(1.0, 0.3, smoothstep(0.0, 1.0, p.y)) * smoothstep(1.0, 0.86, p.y);
  float haze = 0.62 + 0.76 * noise(vec2(p.x / w * 2.2 + time * 0.35, p.y * 7.0 - time * 0.5));
  float a = edge * fall * haze * 0.5;
  return half4(vec3(1.0, 0.92, 0.74) * a, a);
}`)!;

const SWING = { duration: 720, dampingRatio: 0.58 };
const SNAP = { duration: 380, dampingRatio: 0.5 };

export const Lights = memo(function Lights({
  g,
  spot,
  clock,
}: {
  g: Geometry;
  spot: Spot;
  clock: SharedValue<number>;
}) {
  const x = useSharedValue(spot.x);
  const y = useSharedValue(spot.y);
  const r = useSharedValue(spot.r);
  const flat = useSharedValue(spot.flat);
  const power = useSharedValue(0);
  const flare = useSharedValue(0);

  useEffect(() => {
    const spring = spot.snap ? SNAP : SWING;
    x.set(withSpring(spot.x, spring));
    y.set(withSpring(spot.y, spring));
    r.set(withSpring(spot.r, spring));
    flat.set(withTiming(spot.flat, { duration: 400 }));
    power.set(withTiming(spot.power, { duration: 500 }));
    if (spot.snap)
      flare.set(
        withSequence(
          withTiming(1, { duration: 90 }),
          withTiming(0, { duration: 700, easing: Easing.out(Easing.quad) }),
        ),
      );
  }, [spot.x, spot.y, spot.r, spot.flat, spot.power, spot.snap, x, y, r, flat, power, flare]);

  const lamp = g.lamp;
  const cone = useDerivedValue(() => {
    const sway = Math.sin(clock.value * 0.9) * 4;
    const dx = x.value + sway - lamp.x;
    const dy = y.value - lamp.y;
    return [
      { translateX: lamp.x },
      { translateY: lamp.y },
      { rotate: Math.atan2(-dx, dy) },
      { scaleX: r.value * 1.05 },
      { scaleY: Math.hypot(dx, dy) + r.value * flat.value * 0.4 },
    ];
  });
  const pool = useDerivedValue(() => [
    { translateX: x.value + Math.sin(clock.value * 0.9) * 4 },
    { translateY: y.value },
    { scaleX: r.value * 1.25 },
    { scaleY: r.value * 1.25 * flat.value },
  ]);
  const uniforms = useDerivedValue(() => ({ time: clock.value }));
  const strength = useDerivedValue(() => Math.min(1, power.value * (1 + flare.value * 0.7)));
  const glow = useDerivedValue(() => Math.min(1, power.value * (0.75 + flare.value * 0.6)));
  const flicker = useDerivedValue(
    () => 0.5 + 0.14 * Math.sin(clock.value * 17) * Math.sin(clock.value * 5.3),
  );

  return (
    <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
      <Group transform={cone} opacity={strength}>
        <Rect x={-1} y={0} width={2} height={1}>
          <Shader source={beam} uniforms={uniforms} />
        </Rect>
      </Group>
      <Group transform={pool} opacity={glow}>
        <Oval x={-1} y={-1} width={2} height={2}>
          <RadialGradient
            c={vec(0, 0)}
            r={1}
            colors={["rgba(255,236,190,0.34)", "rgba(255,226,170,0.16)", "rgba(255,226,170,0)"]}
            positions={[0, 0.6, 1]}
          />
        </Oval>
      </Group>
      <Group opacity={flicker}>
        <Rect x={0} y={g.height - 190 * g.u} width={g.width} height={190 * g.u}>
          <RadialGradient
            c={vec(g.cx, g.height + 30 * g.u)}
            r={g.width * 0.8}
            colors={["rgba(255,190,96,0.42)", "rgba(255,170,80,0.1)", "rgba(255,170,80,0)"]}
          />
        </Rect>
      </Group>
    </Canvas>
  );
});
