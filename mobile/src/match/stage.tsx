import {
  BlurMask,
  Canvas,
  Circle,
  DashPathEffect,
  Fill,
  Group,
  LinearGradient,
  Oval,
  Path,
  RadialGradient,
  Rect,
  Shader,
  Skia,
  SweepGradient,
  vec,
} from "@shopify/react-native-skia";
import { memo, useEffect, useMemo } from "react";
import { StyleSheet } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { colors } from "../theme";
import type { Geometry } from "./geometry";

const NOISE = `
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0; float a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
  return v;
}
`;

const velvet = Skia.RuntimeEffect.Make(`
uniform float period;
uniform float wander;
uniform float sheen;
uniform vec3 lo;
uniform vec3 hi;
${NOISE}
half4 main(vec2 p) {
  float x = p.x + wander * (noise(vec2(p.x * 0.013, p.y * 0.005)) - 0.5) * period * 2.0;
  float t = x / period * 6.28318;
  float fold = clamp(0.5 + 0.5 * (sin(t) + 0.35 * sin(t * 2.3 + 1.7)) / 1.35, 0.0, 1.0);
  float fibre = (noise(p * 2.4) - 0.5) * 0.14 + (noise(vec2(p.x * 3.0, p.y * 0.35)) - 0.5) * 0.1;
  vec3 c = mix(lo, hi, pow(fold, 2.6));
  c += hi * pow(fold, 16.0) * sheen;
  c *= 1.0 + fibre;
  return half4(c, 1.0);
}`)!;

const swag = Skia.RuntimeEffect.Make(`
uniform float span;
uniform float droop;
uniform float period;
uniform vec3 lo;
uniform vec3 hi;
${NOISE}
half4 main(vec2 p) {
  float k = 2.0 * fract(p.x / span) - 1.0;
  float sag = droop * (1.0 - k * k);
  float y = p.y - sag * (0.35 + p.y / (droop * 2.4));
  float t = y / period * 6.28318 + noise(vec2(p.x * 0.02, p.y * 0.05)) * 1.2;
  float fold = clamp(0.5 + 0.5 * sin(t), 0.0, 1.0);
  float pinch = 1.0 - pow(abs(k), 6.0) * 0.55;
  float fibre = (noise(p * 2.4) - 0.5) * 0.14;
  vec3 c = mix(lo, hi, pow(fold, 2.2) * pinch);
  c += hi * pow(fold, 14.0) * 0.22 * pinch;
  c *= 1.0 + fibre;
  return half4(c, 1.0);
}`)!;

const baize = Skia.RuntimeEffect.Make(`
uniform vec2 centre;
uniform vec2 radii;
uniform vec3 lo;
uniform vec3 mid;
uniform vec3 hi;
${NOISE}
half4 main(vec2 p) {
  vec2 q = (p - centre) / radii;
  float r = length(q + vec2(0.0, 0.12));
  vec2 n = vec2(p.x, p.y / 0.62);
  float fibre = fbm(n * 1.7) * 0.55 + noise(n * 5.5) * 0.45;
  float light = smoothstep(1.1, 0.0, r);
  vec3 c = mix(lo, mid, light);
  c = mix(c, hi, pow(light, 2.6) * 0.75);
  c *= 0.84 + fibre * 0.32;
  return half4(c, 1.0);
}`)!;

const planks = Skia.RuntimeEffect.Make(`
uniform vec2 vp;
uniform float height;
uniform vec3 lo;
uniform vec3 hi;
${NOISE}
half4 main(vec2 p) {
  float dy = max(p.y - vp.y, 1.0);
  float depth = 340.0 / dy;
  float px = (p.x - vp.x) * depth / 44.0;
  float id = floor(px);
  float fx = fract(px);
  float seam = smoothstep(0.0, 0.05, fx) * smoothstep(1.0, 0.95, fx);
  float along = depth * 9.0 + hash(vec2(id, 3.0)) * 20.0;
  float grain = fbm(vec2(px * 5.0, along));
  float tone = 0.55 + 0.45 * hash(vec2(id, 7.0));
  vec3 c = mix(lo, hi, grain * tone);
  c *= mix(0.3, 1.0, seam);
  float gloss = smoothstep(vp.y, height, p.y);
  c *= 0.25 + gloss * 1.15;
  return half4(c, 1.0);
}`)!;

export function rgb(hex: string): [number, number, number] {
  const value = parseInt(hex.slice(1), 16);
  return [(value >> 16) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
}

function drape(g: Geometry, side: 1 | -1) {
  const u = g.u;
  const edge = side < 0 ? 0 : g.width;
  const x = (offset: number) => edge - side * offset * u;
  const path = Skia.PathBuilder.Make();
  path.moveTo(x(-12), -4);
  path.lineTo(x(74), -4);
  path.cubicTo(x(86), 120 * u, x(92), 220 * u, x(58), 330 * u);
  path.cubicTo(x(40), 372 * u, x(30), 384 * u, x(26), 392 * u);
  path.cubicTo(x(44), 430 * u, x(56), 500 * u, x(50), 600 * u);
  path.lineTo(x(-12), 620 * u);
  path.close();
  return path.build();
}

function hood(x: number, height: number, u: number) {
  const path = Skia.PathBuilder.Make();
  path.moveTo(x - 17 * u, height + 2);
  path.cubicTo(x - 17 * u, height - 22 * u, x + 17 * u, height - 22 * u, x + 17 * u, height + 2);
  path.close();
  return path.build();
}

function tableOval(g: Geometry, grow: number, dy = 0) {
  const { cx, cy, rx, ry } = g.oval;
  return {
    x: cx - rx - grow,
    y: cy - ry - grow * 0.66 + dy,
    width: (rx + grow) * 2,
    height: (ry + grow * 0.66) * 2,
  };
}

export const Stage = memo(function Stage({ g }: { g: Geometry }) {
  const { u, width, height, oval } = g;
  const horizon = oval.cy - oval.ry - 78 * u;
  const drapes = useMemo(() => [drape(g, -1), drape(g, 1)], [g]);
  const rim = 13 * u;
  const apron = 20 * u;
  const lamps = Array.from({ length: 7 }, (_, index) => ((index + 0.5) / 7) * width);
  const inlay = useMemo(() => {
    const path = Skia.PathBuilder.Make();
    for (let index = 0; index <= 72; index++) {
      const angle = (index / 72) * Math.PI * 2;
      const point = g.project(Math.cos(angle) * g.radius * 0.78, Math.sin(angle) * g.radius * 0.78);
      if (index === 0) path.moveTo(point.x, point.y);
      else path.lineTo(point.x, point.y);
    }
    path.close();
    return path.build();
  }, [g]);
  const rosette = useMemo(() => {
    const path = Skia.PathBuilder.Make();
    const petals = 8;
    for (let ring = 0; ring < 2; ring++) {
      const size = g.radius * (ring ? 0.2 : 0.33);
      for (let index = 0; index < petals; index++) {
        const angle = ((index + ring * 0.5) / petals) * Math.PI * 2;
        const tip = g.project(Math.cos(angle) * size, Math.sin(angle) * size);
        const left = g.project(
          Math.cos(angle - 0.34) * size * 0.62,
          Math.sin(angle - 0.34) * size * 0.62,
        );
        const right = g.project(
          Math.cos(angle + 0.34) * size * 0.62,
          Math.sin(angle + 0.34) * size * 0.62,
        );
        const base = g.project(0, 0);
        path.moveTo(base.x, base.y);
        path.quadTo(left.x, left.y, tip.x, tip.y);
        path.quadTo(right.x, right.y, base.x, base.y);
      }
    }
    return path.build();
  }, [g]);

  return (
    <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
      <Fill color={colors.night} />
      <Rect x={0} y={0} width={width} height={horizon + 40 * u}>
        <Shader
          source={velvet}
          uniforms={{
            period: 46 * u,
            wander: 1.1,
            sheen: 0.16,
            lo: rgb("#150409"),
            hi: rgb("#6a0f1c"),
          }}
        />
      </Rect>
      <Rect x={0} y={0} width={width} height={horizon + 40 * u}>
        <LinearGradient
          start={vec(0, 0)}
          end={vec(0, horizon + 40 * u)}
          colors={[
            "rgba(7,3,10,0.3)",
            "rgba(7,3,10,0.08)",
            "rgba(7,3,10,0.45)",
            "rgba(7,3,10,0.9)",
          ]}
          positions={[0, 0.3, 0.8, 1]}
        />
      </Rect>
      <Rect x={0} y={horizon} width={width} height={height - horizon}>
        <Shader
          source={planks}
          uniforms={{
            vp: [g.cx, horizon - 60 * u],
            height,
            lo: rgb("#0b0405"),
            hi: rgb("#4a2716"),
          }}
        />
      </Rect>
      <Rect x={0} y={horizon - 8 * u} width={width} height={90 * u}>
        <LinearGradient
          start={vec(0, horizon - 8 * u)}
          end={vec(0, horizon + 82 * u)}
          colors={["rgba(7,3,10,0.9)", "rgba(7,3,10,0.6)", "rgba(7,3,10,0)"]}
          positions={[0, 0.2, 1]}
        />
      </Rect>
      <Circle cx={g.cx} cy={horizon * 0.3} r={width * 0.72}>
        <RadialGradient
          c={vec(g.cx, horizon * 0.3)}
          r={width * 0.72}
          colors={["rgba(255,196,128,0.3)", "rgba(255,150,100,0.1)", "rgba(255,150,100,0)"]}
        />
      </Circle>
      {drapes.map((path, index) => (
        <Group key={index}>
          <Path path={path}>
            <Shader
              source={velvet}
              uniforms={{
                period: 21 * u,
                wander: 0.7,
                sheen: 0.3,
                lo: rgb(colors.velvetDeep),
                hi: rgb(colors.velvet),
              }}
            />
          </Path>
          <Path path={path}>
            <LinearGradient
              start={vec(index ? width : 0, 0)}
              end={vec(index ? width - 96 * u : 96 * u, 0)}
              colors={["rgba(7,3,10,0.82)", "rgba(7,3,10,0.2)", "rgba(255,190,130,0.16)"]}
              positions={[0, 0.7, 1]}
            />
          </Path>
          <Path path={path}>
            <LinearGradient
              start={vec(0, 0)}
              end={vec(0, 620 * u)}
              colors={["rgba(7,3,10,0)", "rgba(7,3,10,0.3)", "rgba(7,3,10,0.95)"]}
              positions={[0.25, 0.6, 1]}
            />
          </Path>
        </Group>
      ))}

      <Oval rect={tableOval(g, 30 * u, 44 * u)} color="rgba(0,0,0,0.78)">
        <BlurMask blur={26 * u} style="normal" />
      </Oval>
      <Oval rect={tableOval(g, 0, apron)}>
        <LinearGradient
          start={vec(0, 0)}
          end={vec(width, 0)}
          colors={["#1c0d05", colors.goldDeep, "#f2c877", colors.goldDeep, "#2a1407", "#1c0d05"]}
          positions={[0, 0.2, 0.42, 0.62, 0.85, 1]}
        />
      </Oval>
      <Oval rect={tableOval(g, 0, apron)}>
        <LinearGradient
          start={vec(0, oval.cy)}
          end={vec(0, oval.cy + oval.ry + apron)}
          colors={["rgba(20,8,4,0)", "rgba(20,8,4,0.1)", "rgba(20,8,4,0.78)"]}
          positions={[0, 0.82, 1]}
        />
      </Oval>
      <Oval rect={tableOval(g, 0)}>
        <SweepGradient
          c={vec(oval.cx, oval.cy)}
          colors={[
            colors.gold,
            colors.goldDeep,
            colors.goldLit,
            colors.gold,
            colors.goldShade,
            colors.gold,
            "#fff3c4",
            colors.goldDeep,
            colors.gold,
          ]}
        />
      </Oval>
      <Oval
        rect={tableOval(g, -1.2 * u)}
        style="stroke"
        strokeWidth={1.4 * u}
        color="rgba(255,248,214,0.6)"
      />
      <Oval
        rect={tableOval(g, -rim * 0.5)}
        style="stroke"
        strokeWidth={1.1 * u}
        color="rgba(74,44,12,0.7)"
      />
      <Oval rect={tableOval(g, -rim)}>
        <Shader
          source={baize}
          uniforms={{
            centre: [oval.cx, oval.cy],
            radii: [oval.rx, oval.ry],
            lo: rgb(colors.baizeDeep),
            mid: rgb(colors.baize),
            hi: rgb(colors.baizeLit),
          }}
        />
      </Oval>
      <Group clip={Skia.Path.Oval(tableOval(g, -rim))}>
        <Oval
          rect={tableOval(g, -rim + 6 * u, 5 * u)}
          style="stroke"
          strokeWidth={20 * u}
          color="rgba(10,2,6,0.62)"
        >
          <BlurMask blur={12 * u} style="normal" />
        </Oval>
        <Path path={rosette} color="rgba(30,4,12,0.22)" />
        <Path path={rosette} style="stroke" strokeWidth={1 * u} color="rgba(227,180,84,0.2)" />
        <Path path={inlay} style="stroke" strokeWidth={2.2 * u} color="rgba(227,180,84,0.4)" />
        <Path path={inlay} style="stroke" strokeWidth={0.8 * u} color="rgba(255,240,190,0.4)" />
      </Group>

      <Rect x={0} y={height - 300 * u} width={width} height={300 * u}>
        <LinearGradient
          start={vec(0, height)}
          end={vec(0, height - 300 * u)}
          colors={["rgba(255,176,84,0.5)", "rgba(255,150,70,0.16)", "rgba(255,150,70,0)"]}
          positions={[0, 0.45, 1]}
        />
      </Rect>
      {lamps.map((x) => (
        <Group key={x}>
          <Circle cx={x} cy={height - 8 * u} r={46 * u}>
            <RadialGradient
              c={vec(x, height - 8 * u)}
              r={46 * u}
              colors={["rgba(255,226,160,0.6)", "rgba(255,180,90,0.18)", "rgba(255,180,90,0)"]}
            />
          </Circle>
          <Oval x={x - 13 * u} y={height - 24 * u} width={26 * u} height={30 * u} color="#fff3cf">
            <BlurMask blur={7 * u} style="normal" />
          </Oval>
          <Path path={hood(x, height, u)}>
            <LinearGradient
              start={vec(x, height - 17 * u)}
              end={vec(x, height)}
              colors={["#8a6226", "#3a2209", "#160b03"]}
            />
          </Path>
          <Path
            path={hood(x, height, u)}
            style="stroke"
            strokeWidth={1.3 * u}
            color="rgba(255,224,150,0.85)"
          />
        </Group>
      ))}
      <Rect x={0} y={0} width={width} height={height}>
        <RadialGradient
          c={vec(g.cx, height * 0.5)}
          r={height * 0.62}
          colors={["rgba(7,3,10,0)", "rgba(7,3,10,0)", "rgba(7,3,10,0.6)"]}
          positions={[0, 0.62, 1]}
        />
      </Rect>
    </Canvas>
  );
});

function tassel(x: number, y: number, u: number) {
  const path = Skia.PathBuilder.Make();
  path.addCircle(x, y + 5 * u, 4.2 * u);
  path.moveTo(x - 4 * u, y + 8 * u);
  path.lineTo(x + 4 * u, y + 8 * u);
  path.lineTo(x + 5.5 * u, y + 24 * u);
  path.lineTo(x - 5.5 * u, y + 24 * u);
  path.close();
  return path.build();
}

export const Valance = memo(function Valance({ g }: { g: Geometry }) {
  const { u, width } = g;
  const swags = 3;
  const span = width / swags;
  const base = Math.max(g.top - 6 * u, 40 * u);
  const droop = 24 * u;
  const { fill, edge } = useMemo(() => {
    const fill = Skia.PathBuilder.Make();
    const edge = Skia.PathBuilder.Make();
    fill.moveTo(-4, -4);
    fill.lineTo(-4, base);
    edge.moveTo(-4, base);
    for (let index = 0; index < swags; index++) {
      const from = index * span;
      const args = [
        from + span * 0.28,
        base + droop * 1.34,
        from + span * 0.72,
        base + droop * 1.34,
        from + span + (index === swags - 1 ? 4 : 0),
        base,
      ] as const;
      fill.cubicTo(...args);
      edge.cubicTo(...args);
    }
    fill.lineTo(width + 4, -4);
    fill.close();
    return { fill: fill.build(), edge: edge.build() };
  }, [base, droop, span, width]);

  return (
    <Canvas
      style={{ position: "absolute", left: 0, top: 0, width, height: base + droop + 60 * u }}
      pointerEvents="none"
    >
      <Path
        path={edge}
        style="stroke"
        strokeWidth={16 * u}
        color="rgba(0,0,0,0.6)"
        transform={[{ translateY: 12 * u }]}
      >
        <BlurMask blur={10 * u} style="normal" />
      </Path>
      <Path path={fill}>
        <Shader
          source={swag}
          uniforms={{
            span,
            droop,
            period: 13 * u,
            lo: rgb(colors.velvetDeep),
            hi: rgb(colors.velvetLit),
          }}
        />
      </Path>
      <Path path={fill}>
        <LinearGradient
          start={vec(0, 0)}
          end={vec(0, base + droop)}
          colors={["rgba(7,3,10,0.86)", "rgba(7,3,10,0.3)", "rgba(7,3,10,0)"]}
          positions={[0, 0.55, 1]}
        />
      </Path>
      <Path
        path={edge}
        style="stroke"
        strokeWidth={9 * u}
        color={colors.goldDeep}
        transform={[{ translateY: 3.5 * u }]}
      >
        <DashPathEffect intervals={[1.3 * u, 1.1 * u]} />
      </Path>
      <Path
        path={edge}
        style="stroke"
        strokeWidth={6 * u}
        color={colors.gold}
        transform={[{ translateY: 2 * u }]}
      >
        <DashPathEffect intervals={[1.1 * u, 1.3 * u]} />
      </Path>
      <Path path={edge} style="stroke" strokeWidth={2.6 * u} color={colors.goldLit} />
      {Array.from({ length: swags - 1 }, (_, index) => (
        <Group key={index}>
          <Path path={tassel((index + 1) * span, base, u)} color={colors.goldDeep} />
          <Path path={tassel((index + 1) * span, base, u)}>
            <LinearGradient
              start={vec((index + 1) * span - 5 * u, 0)}
              end={vec((index + 1) * span + 5 * u, 0)}
              colors={[colors.goldDeep, colors.goldLit, colors.gold, colors.goldDeep]}
            />
          </Path>
        </Group>
      ))}
    </Canvas>
  );
});

function Half({ g, side, open }: { g: Geometry; side: 1 | -1; open: { value: number } }) {
  const { u, height } = g;
  const half = g.width / 2 + 2;
  const style = useAnimatedStyle(() => ({
    opacity: 1 - Math.max(0, (open.value - 0.8) / 0.2),
    transform: [
      { scaleX: 1 - open.value * 0.88 },
      { skewX: `${side * Math.sin(open.value * Math.PI) * 3}deg` },
    ],
  }));
  const seam = side < 0 ? half : 0;
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: "absolute",
          top: 0,
          width: half,
          height,
          transformOrigin: side < 0 ? "left" : "right",
        },
        side < 0 ? { left: 0 } : { right: 0 },
        style,
      ]}
    >
      <Canvas style={StyleSheet.absoluteFill}>
        <Rect x={0} y={0} width={half} height={height}>
          <Shader
            source={velvet}
            uniforms={{
              period: 38 * u,
              wander: 0.9,
              sheen: 0.3,
              lo: rgb("#3a0710"),
              hi: rgb("#c2202f"),
            }}
          />
        </Rect>
        <Rect x={0} y={0} width={half} height={height}>
          <LinearGradient
            start={vec(0, 0)}
            end={vec(0, height)}
            colors={[
              "rgba(7,3,10,0.86)",
              "rgba(7,3,10,0.4)",
              "rgba(7,3,10,0.05)",
              "rgba(255,176,96,0.26)",
            ]}
            positions={[0, 0.34, 0.74, 1]}
          />
        </Rect>
        <Rect x={0} y={0} width={half} height={height}>
          <LinearGradient
            start={vec(seam, 0)}
            end={vec(seam - side * 46 * u, 0)}
            colors={["rgba(7,3,10,0.75)", "rgba(7,3,10,0)"]}
          />
        </Rect>
        <Rect x={0} y={height - 26 * u} width={half} height={5 * u} color={colors.goldDeep} />
        <Rect x={0} y={height - 27 * u} width={half} height={2.4 * u} color={colors.gold} />
        <Path
          path={`M0 ${height - 17 * u} L${half} ${height - 17 * u}`}
          style="stroke"
          strokeWidth={9 * u}
          color={colors.gold}
        >
          <DashPathEffect intervals={[1.2 * u, 1.2 * u]} />
        </Path>
      </Canvas>
    </Animated.View>
  );
}

export const Curtain = memo(function Curtain({ g, cue }: { g: Geometry; cue: string }) {
  const open = useSharedValue(0);
  useEffect(() => {
    open.set(
      withSequence(
        withTiming(0, { duration: 240, easing: Easing.out(Easing.quad) }),
        withTiming(1, { duration: 820, easing: Easing.bezier(0.5, 0, 0.2, 1) }),
      ),
    );
  }, [open, cue]);
  return (
    <>
      <Half g={g} side={-1} open={open} />
      <Half g={g} side={1} open={open} />
    </>
  );
});
