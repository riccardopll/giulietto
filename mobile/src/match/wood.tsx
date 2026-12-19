import { Canvas, Fill, ImageShader, Shader, Skia, rect } from "@shopify/react-native-skia";
import { useEffect, useMemo } from "react";
import { PixelRatio, StyleSheet } from "react-native";
import { Easing, useDerivedValue, withRepeat, withTiming } from "react-native-reanimated";
import { clock, room, spot } from "./light";

const NOISE = `
float hash(float2 p) {
  return fract(sin(dot(p, float2(127.1, 311.7))) * 43758.5453);
}
float noise(float2 p) {
  float2 i = floor(p);
  float2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + float2(1.0, 0.0)), f.x),
             mix(hash(i + float2(0.0, 1.0)), hash(i + float2(1.0, 1.0)), f.x), f.y);
}
float fbm(float2 p) {
  float a = 0.5;
  float s = 0.0;
  for (int i = 0; i < 5; i++) {
    s += a * noise(p);
    p = p * 2.03 + 17.0;
    a *= 0.5;
  }
  return s;
}
`;

const woodEffect = Skia.RuntimeEffect.Make(`
uniform float2 res;
uniform float scale;
${NOISE}
float segment(float2 p, float2 a, float2 b) {
  float2 pa = p - a;
  float2 ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h);
}
half4 main(float2 xy) {
  float2 p = xy / scale;
  float pw = res.x / 4.4;
  float px = p.x / pw + 0.2;
  float id = floor(px);
  float fx = fract(px);
  float jointY = res.y * (0.16 + 0.68 * hash(float2(id, 9.0)));
  float half_ = step(jointY, p.y);
  float r = hash(float2(id, 3.0 + half_ * 5.0));
  float2 q = float2(p.x, p.y + r * 700.0);

  float warp = fbm(float2(q.x * 0.010 + id * 3.7, q.y * 0.0032));
  float2 k1 = float2(res.x * 0.83, res.y * 0.585);
  float2 k2 = float2(res.x * 0.30, res.y * 0.262);
  float2 d1 = (p - k1) * float2(1.0, 0.42);
  float2 d2 = (p - k2) * float2(1.0, 0.5);
  float kn1 = exp(-dot(d1, d1) / 420.0);
  float kn2 = exp(-dot(d2, d2) / 260.0);
  float phase = q.x / 9.5 + warp * 5.2 + r * 30.0;
  phase = mix(phase, length(d1) * 0.34, clamp(kn1 * 1.5, 0.0, 1.0));
  phase = mix(phase, length(d2) * 0.4, clamp(kn2 * 1.5, 0.0, 1.0));
  float band = 0.5 + 0.5 * sin(phase * 6.2831);
  float late = pow(1.0 - band, 3.0);

  float fibre = noise(float2(q.x * 2.3, q.y * 0.035)) * 0.6 + noise(float2(q.x * 5.5, q.y * 0.09)) * 0.4;
  float tone = fbm(float2(q.x * 0.02, q.y * 0.004) + id * 5.0);
  float pore = smoothstep(0.74, 0.95, noise(float2(q.x * 3.1, q.y * 0.11)));

  float3 base = mix(float3(0.215, 0.112, 0.058), float3(0.42, 0.235, 0.125), tone);
  base *= 0.80 + 0.40 * fibre;
  base *= 1.0 - 0.42 * late;
  base *= 1.0 - 0.28 * pore;
  base *= 0.78 + 0.44 * r;
  base.r *= 1.0 + 0.10 * hash(float2(id, 21.0));
  base *= 1.0 - 0.6 * smoothstep(0.5, 1.0, kn1 * 1.3);
  base *= 1.0 - 0.6 * smoothstep(0.5, 1.0, kn2 * 1.3);

  float wear = fbm(p * 0.013 + 40.0);
  base *= 0.86 + 0.32 * wear;

  float e = min(fx, 1.0 - fx) * pw;
  base *= mix(0.10, 1.0, smoothstep(0.0, 1.5, e));
  base *= 0.86 + 0.14 * smoothstep(0.0, 8.0, e);
  base += 0.045 * smoothstep(3.2, 1.3, e) * step(fx, 0.5);
  float j = abs(p.y - jointY);
  base *= mix(0.14, 1.0, smoothstep(0.0, 1.3, j));
  base += 0.035 * smoothstep(3.0, 1.2, p.y - jointY) * step(jointY, p.y);
  float2 nq = float2(abs(abs(fx - 0.5) * pw - pw * 0.3), abs(j - 10.0));
  float nail = smoothstep(2.7, 1.9, length(nq));
  base = mix(base, float3(0.045, 0.04, 0.04), nail);

  float s = segment(p, res * float2(0.16, 0.50), res * float2(0.40, 0.43));
  s = min(s, segment(p, res * float2(0.55, 0.66), res * float2(0.86, 0.61)));
  s = min(s, segment(p, res * float2(0.62, 0.36), res * float2(0.71, 0.47)));
  s = min(s, segment(p, res * float2(0.20, 0.70), res * float2(0.33, 0.74)));
  s = min(s, segment(p, res * float2(0.42, 0.20), res * float2(0.60, 0.245)));
  base += 0.075 * smoothstep(0.9, 0.15, s) * smoothstep(0.25, 0.6, noise(p * 0.5));

  float2 wc = res * float2(0.705, 0.268);
  float stain = smoothstep(3.4, 0.5, abs(length(p - wc) - 25.0))
    * (0.3 + 0.7 * smoothstep(0.3, 0.62, fbm(p * 0.08 + 7.0)));
  stain = max(stain, 0.55 * smoothstep(3.0, 0.5, abs(length(p - wc - float2(11.0, 7.0)) - 25.0))
    * smoothstep(0.42, 0.7, fbm(p * 0.07 + 31.0)));
  stain = max(stain, 0.8 * smoothstep(4.5, 2.5, length(p - wc - float2(-38.0, 21.0))));
  base = mix(base, base * float3(0.60, 0.26, 0.30), stain * 0.8);

  return half4(base, 1.0);
}`)!;

const lightEffect = Skia.RuntimeEffect.Make(`
uniform shader wood;
uniform float2 res;
uniform float2 lamp;
uniform float3 spot;
float hash(float2 p) {
  return fract(sin(dot(p, float2(127.1, 311.7))) * 43758.5453);
}
half4 main(float2 xy) {
  float3 albedo = wood.eval(xy).rgb;
  float2 d = (xy - lamp) / float2(res.x * 0.86, res.x * 0.98);
  float r2 = dot(d, d);
  float pool = exp(-r2 * 1.9) * 0.95 + 0.06;
  float2 sd = (xy - spot.xy) / 74.0;
  float beam = spot.z * exp(-dot(sd, sd));
  float3 warm = float3(1.0, 0.79, 0.54);
  float3 light = float3(0.03, 0.034, 0.06) + warm * (pool * pool * 2.5 + beam * 0.9);
  float3 col = albedo * light;
  float luma = dot(albedo, float3(0.3, 0.5, 0.2));
  col += float3(1.0, 0.76, 0.48) * exp(-r2 * 6.5) * (0.035 + luma * 0.42);
  col = col / (1.0 + col * 0.28);
  col += (hash(xy) - 0.5) * 0.012;
  return half4(col, 1.0);
}`)!;

function render(width: number, height: number, scale: number) {
  const surface = Skia.Surface.MakeOffscreen(Math.round(width * scale), Math.round(height * scale));
  if (!surface) return null;
  const paint = Skia.Paint();
  paint.setShader(woodEffect.makeShader([width, height, scale]));
  surface.getCanvas().drawPaint(paint);
  surface.flush();
  return surface.makeImageSnapshot().makeNonTextureImage();
}

export function Wood({ width, height }: { width: number; height: number }) {
  const image = useMemo(() => render(width, height, PixelRatio.get()), [width, height]);

  useEffect(() => {
    clock.value = 0;
    clock.value = withRepeat(withTiming(1, { duration: 16000, easing: Easing.linear }), -1);
  }, []);

  const uniforms = useDerivedValue(() => {
    const turn = clock.value * Math.PI * 2;
    return {
      res: [width, height],
      lamp: [
        room.lampX.value + Math.sin(turn) * 11,
        room.lampY.value + Math.sin(turn * 2 + 1) * 7,
      ],
      spot: [spot.x.value, spot.y.value, spot.amount.value],
    };
  });

  return (
    <Canvas style={StyleSheet.absoluteFill}>
      <Fill>
        <Shader source={lightEffect} uniforms={uniforms}>
          {image ? (
            <ImageShader image={image} fit="fill" rect={rect(0, 0, width, height)} />
          ) : (
            <Shader source={woodEffect} uniforms={{ res: [width, height], scale: 1 }} />
          )}
        </Shader>
      </Fill>
    </Canvas>
  );
}
