import {
  BlurMask,
  Canvas,
  Circle,
  Group,
  Oval,
  Path,
  RadialGradient,
  Rect,
  Shader,
  Skia,
  SweepGradient,
  Text,
  vec,
  type SkFont,
} from "@shopify/react-native-skia";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet } from "react-native";
import {
  Easing,
  useDerivedValue,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { ink } from "../theme";
import {
  arch,
  blob,
  centred,
  circle,
  crack,
  loop,
  path,
  splatter,
  star,
  tallyStroke,
  wearShader,
} from "./art";
import type { Geometry, SeatSpot } from "./layout";
import { useFaces, type Faces } from "./page";

export type SeatInk = {
  id: string;
  bid: number | null;
  stampDelay: number;
  taken: number;
  tallyDelay: number;
  lives: number;
  total: number;
  turn: boolean;
  out: boolean;
  verdict: { lost: number; delay: number } | null;
};

export function arrow(x: number, y: number, s: number, up: boolean) {
  const k = up ? -1 : 1;
  const p = (dx: number, dy: number) => `${(x + dx * s).toFixed(2)} ${(y + dy * s * k).toFixed(2)}`;
  return `M${p(0, 1)}L${p(0.82, 0.02)}L${p(0.33, 0.02)}L${p(0.33, -1)}L${p(-0.33, -1)}L${p(-0.33, 0.02)}L${p(-0.82, 0.02)}Z`;
}

export function tick(x: number, y: number, s: number) {
  const p = (dx: number, dy: number) => `${(x + dx * s).toFixed(2)} ${(y + dy * s).toFixed(2)}`;
  return `M${p(-0.88, 0.02)}L${p(-0.56, -0.3)}L${p(-0.24, 0.08)}L${p(0.56, -0.82)}L${p(0.9, -0.52)}L${p(-0.24, 0.78)}Z`;
}

function Worn({
  x,
  y,
  r,
  strength = 0.8,
  children,
}: {
  x: number;
  y: number;
  r: number;
  strength?: number;
  children: React.ReactNode;
}) {
  const box = useMemo(() => Skia.XYWHRect(x - r, y - r, r * 2, r * 2), [x, y, r]);
  return (
    <Group clip={box}>
      <Group layer>
        {children}
        <Rect rect={box} blendMode="dstIn">
          <Shader source={wearShader} uniforms={{ strength }} />
        </Rect>
      </Group>
    </Group>
  );
}

function Imprint({
  x,
  y,
  size,
  value,
  delay,
  seed,
  font,
}: {
  x: number;
  y: number;
  size: number;
  value: number | null;
  delay: number;
  seed: number;
  font: SkFont;
}) {
  const shown = useSharedValue(0);
  const burst = useSharedValue(0);
  const [kept, setKept] = useState(value);
  if (value !== null && value !== kept) setKept(value);
  const on = value !== null;
  useEffect(() => {
    if (!on) return;
    shown.set(withDelay(delay, withTiming(1, { duration: 30 })));
    burst.set(withDelay(delay, withTiming(1, { duration: 260, easing: Easing.out(Easing.cubic) })));
  }, [shown, burst, on, delay]);
  const text = String(value ?? kept ?? "");
  const turn = ((seed * 47) % 23) - 11;
  const dots = useMemo(() => splatter(x, y, size * 0.5, seed), [x, y, size, seed]);
  const at = centred(font, text, x, y);
  const spread = useDerivedValue(() => [{ scale: 0.45 + 0.55 * burst.value }]);
  return (
    <Group opacity={shown}>
      <Group transform={spread} origin={vec(x, y)}>
        {dots.map((dot, index) => (
          <Circle
            key={index}
            cx={dot.x}
            cy={dot.y}
            r={dot.r}
            color={ink.ultramarine}
            opacity={0.85}
          />
        ))}
      </Group>
      <Group transform={[{ rotate: (turn * Math.PI) / 180 }]} origin={vec(x, y)}>
        <Worn x={x} y={y} r={size * 0.56}>
          <Circle
            cx={x}
            cy={y}
            r={size * 0.45}
            style="stroke"
            strokeWidth={size * 0.07}
            color={ink.ultramarine}
          />
          <Circle
            cx={x}
            cy={y}
            r={size * 0.36}
            style="stroke"
            strokeWidth={size * 0.022}
            color={ink.ultramarine}
          />
          <Text text={text} font={font} x={at.x} y={at.y} color={ink.ultramarine} />
        </Worn>
      </Group>
    </Group>
  );
}

function Outcome({
  g,
  lost,
  delay,
  faces,
}: {
  g: Geometry;
  lost: number;
  delay: number;
  faces: Faces;
}) {
  const x = g.cx;
  const y = g.cy;
  const size = g.radius * 0.96;
  const color = lost ? ink.vermilion : ink.green;
  const shown = useSharedValue(0);
  const burst = useSharedValue(0);
  useEffect(() => {
    shown.set(withDelay(delay, withTiming(1, { duration: 30 })));
    burst.set(withDelay(delay, withTiming(1, { duration: 300, easing: Easing.out(Easing.cubic) })));
  }, [shown, burst, delay]);
  const font = useMemo(() => Skia.Font(faces.slab, size * 0.5), [faces, size]);
  const art = useMemo(
    () => ({
      dots: splatter(x, y, size * 0.52, 40 + lost, 18),
      glyph: path(
        lost
          ? `M${x - size * 0.31} ${y - size * 0.04}h${size * 0.2}v${size * 0.085}h${-size * 0.2}Z`
          : tick(x, y + size * 0.02, size * 0.25),
      ),
      beads: path(
        Array.from({ length: 28 }, (_, i) => {
          const a = (i / 28) * Math.PI * 2;
          return circle(
            x + Math.cos(a) * size * 0.385,
            y + Math.sin(a) * size * 0.385,
            size * 0.011,
          );
        }).join(""),
      ),
    }),
    [x, y, size, lost],
  );
  const at = centred(font, String(lost), x + size * 0.11, y);
  const spread = useDerivedValue(() => [{ scale: 0.5 + 0.5 * burst.value }]);
  return (
    <Group opacity={shown}>
      <Group transform={spread} origin={vec(x, y)}>
        {art.dots.map((dot, index) => (
          <Circle key={index} cx={dot.x} cy={dot.y} r={dot.r} color={color} opacity={0.85} />
        ))}
      </Group>
      <Group transform={[{ rotate: lost ? -0.19 : 0.14 }]} origin={vec(x, y)}>
        <Worn x={x} y={y} r={size * 0.56} strength={0.7}>
          <Circle cx={x} cy={y} r={size * 0.47} color="rgba(246, 238, 216, 0.5)" />
          <Circle
            cx={x}
            cy={y}
            r={size * 0.45}
            style="stroke"
            strokeWidth={size * 0.055}
            color={color}
          />
          <Circle
            cx={x}
            cy={y}
            r={size * 0.335}
            style="stroke"
            strokeWidth={size * 0.016}
            color={color}
          />
          <Path path={art.beads} color={color} />
          <Path path={art.glyph} color={color} />
          {lost > 0 && <Text text={String(lost)} font={font} x={at.x} y={at.y} color={color} />}
        </Worn>
      </Group>
    </Group>
  );
}

function Stroke({
  d,
  width,
  delay,
  color = ink.black,
}: {
  d: string;
  width: number;
  delay: number;
  color?: string;
}) {
  const end = useSharedValue(0);
  const shape = useMemo(() => path(d), [d]);
  useEffect(() => {
    end.set(withDelay(delay, withTiming(1, { duration: 300, easing: Easing.out(Easing.quad) })));
  }, [end, delay]);
  return (
    <Path
      path={shape}
      style="stroke"
      strokeWidth={width}
      strokeCap="round"
      color={color}
      end={end}
      opacity={0.9}
    />
  );
}

function Tally({
  spot,
  count,
  delay,
  seed,
}: {
  spot: SeatSpot;
  count: number;
  delay: number;
  seed: number;
}) {
  const { x, y, size } = spot.tally;
  const left = spot.frame ? x - size * 0.5 : x;
  return (
    <Group>
      {Array.from({ length: count }, (_, index) => (
        <Stroke
          key={index}
          d={tallyStroke(left, y, size, index, seed)}
          width={Math.max(2.5, size * 0.125)}
          delay={delay}
        />
      ))}
    </Group>
  );
}

function SealBody({ x, y, r, seed }: { x: number; y: number; r: number; seed: number }) {
  const art = useMemo(
    () => ({
      cast: path(blob(x + r * 0.1, y + r * 0.2, r * 1.03, seed)),
      wax: path(blob(x, y, r, seed)),
      emblem: path(star(x, y, r * 0.4)),
      light: path(star(x + r * 0.05, y + r * 0.07, r * 0.4)),
    }),
    [x, y, r, seed],
  );
  return (
    <Group>
      <Path path={art.cast} color="rgba(46, 14, 2, 0.55)">
        <BlurMask blur={r * 0.22} style="normal" />
      </Path>
      <Path path={art.wax}>
        <RadialGradient
          c={vec(x - r * 0.35, y - r * 0.42)}
          r={r * 1.6}
          colors={["#e8604a", ink.wax, ink.waxDark]}
          positions={[0, 0.45, 1]}
        />
      </Path>
      <Circle cx={x} cy={y} r={r * 0.64}>
        <RadialGradient
          c={vec(x + r * 0.25, y + r * 0.3)}
          r={r * 1.1}
          colors={["#cf4532", "#9c1d12"]}
        />
      </Circle>
      <Circle
        cx={x - r * 0.03}
        cy={y - r * 0.04}
        r={r * 0.64}
        style="stroke"
        strokeWidth={r * 0.09}
        color="rgba(84, 10, 4, 0.75)"
      />
      <Circle
        cx={x + r * 0.04}
        cy={y + r * 0.05}
        r={r * 0.67}
        style="stroke"
        strokeWidth={r * 0.06}
        color="rgba(255, 150, 120, 0.4)"
      />
      <Path path={art.light} color="rgba(255, 150, 120, 0.55)" />
      <Path path={art.emblem} color="rgba(96, 14, 8, 0.85)" />
      <Oval
        x={x - r * 0.78}
        y={y - r * 0.82}
        width={r * 0.62}
        height={r * 0.34}
        color="rgba(255, 235, 220, 0.6)"
        transform={[{ rotate: -0.6 }]}
        origin={vec(x - r * 0.47, y - r * 0.65)}
      >
        <BlurMask blur={r * 0.1} style="normal" />
      </Oval>
    </Group>
  );
}

function Seal({
  x,
  y,
  size,
  seed,
  alive,
  delay,
  enter,
}: {
  x: number;
  y: number;
  size: number;
  seed: number;
  alive: boolean;
  delay: number;
  enter: number;
}) {
  const r = size / 2;
  const broken = useSharedValue(alive ? 0 : 1);
  const pop = useSharedValue(0);
  useEffect(() => {
    pop.set(withDelay(enter, withSpring(1, { duration: 520, dampingRatio: 0.5 })));
  }, [pop, enter]);
  const was = useRef(alive);
  useEffect(() => {
    if (alive === was.current) return;
    was.current = alive;
    if (alive) return broken.set(0);
    broken.set(
      withDelay(
        delay,
        withSequence(
          withTiming(0.12, { duration: 110 }),
          withDelay(170, withTiming(1, { duration: 760, easing: Easing.in(Easing.quad) })),
        ),
      ),
    );
  }, [broken, alive, delay]);
  const split = useMemo(() => {
    const cut = crack(x, y, r, seed);
    return { line: path(cut.line), left: path(cut.left), right: path(cut.right) };
  }, [x, y, r, seed]);
  const origin = vec(x, y);
  const whole = useDerivedValue(() => (broken.value > 0.001 ? 0 : 1));
  const parts = useDerivedValue(() =>
    broken.value > 0.001 ? 1 - Math.max(0, (broken.value - 0.62) / 0.38) : 0,
  );
  const stain = useDerivedValue(() => Math.min(1, broken.value * 4));
  const fall = (side: number) => () => {
    "worklet";
    const t = Math.max(0, (broken.value - 0.12) / 0.88);
    const shake = broken.value < 0.12 ? Math.sin(broken.value * 160) * 1.4 : 0;
    return [
      { translateX: shake + side * (r * 0.16 + t * size * 0.9) },
      { translateY: t * t * size * 3.2 - t * size * 0.5 },
      { rotate: side * t * 1.5 },
    ];
  };
  const left = useDerivedValue(fall(-1));
  const right = useDerivedValue(fall(1));
  const grow = useDerivedValue(() => [{ scale: pop.value }]);
  return (
    <Group transform={grow} origin={origin}>
      <Group opacity={stain}>
        <Circle cx={x} cy={y} r={r * 0.92} color="rgba(120, 52, 18, 0.16)" />
        <Circle
          cx={x}
          cy={y}
          r={r * 0.92}
          style="stroke"
          strokeWidth={1}
          color="rgba(120, 40, 14, 0.3)"
        />
      </Group>
      <Group opacity={whole}>
        <SealBody x={x} y={y} r={r} seed={seed} />
      </Group>
      <Group opacity={parts}>
        <Group transform={left} origin={origin}>
          <Group clip={split.left}>
            <SealBody x={x} y={y} r={r} seed={seed} />
          </Group>
        </Group>
        <Group transform={right} origin={origin}>
          <Group clip={split.right}>
            <SealBody x={x} y={y} r={r} seed={seed} />
          </Group>
        </Group>
      </Group>
    </Group>
  );
}

function Seals({ spot, seat, index }: { spot: SeatSpot; seat: SeatInk; index: number }) {
  const { x, y, size } = spot.seals;
  const gap = size * 1.08;
  const gone = seat.verdict?.lost ?? 0;
  return (
    <Group>
      {Array.from({ length: seat.total }, (_, i) => (
        <Seal
          key={i}
          x={x + (i - (seat.total - 1) / 2) * gap}
          y={y + (i % 2 ? 1.5 : -1)}
          size={size}
          seed={index * 10 + i + 1}
          alive={i < seat.lives}
          delay={seat.verdict ? seat.verdict.delay + 420 + (seat.lives + gone - 1 - i) * 260 : 0}
          enter={200 + index * 90 + i * 70}
        />
      ))}
    </Group>
  );
}

function TurnRing({
  spot,
  g,
  on,
  idle,
}: {
  spot: SeatSpot;
  g: Geometry;
  on: boolean;
  idle: SharedValue<number>;
}) {
  const end = useSharedValue(0);
  const shown = useSharedValue(0);
  const shape = useMemo(
    () => path(arch(spot.x, spot.y - 1, g.frame.w, g.frame.h + 2, -5.5)),
    [spot, g],
  );
  useEffect(() => {
    if (on) {
      end.set(0);
      end.set(withTiming(1, { duration: 420, easing: Easing.out(Easing.cubic) }));
    }
    shown.set(withTiming(on ? 1 : 0, { duration: on ? 80 : 260 }));
  }, [end, shown, on]);
  const pulse = useDerivedValue(
    () => shown.value * (0.82 + 0.18 * Math.sin(idle.value * Math.PI * 6)),
  );
  return (
    <Path
      path={shape}
      style="stroke"
      strokeWidth={3.2}
      strokeCap="round"
      color={ink.vermilion}
      end={end}
      opacity={pulse}
    />
  );
}

function Verdict({
  spot,
  lost,
  delay,
  seed,
}: {
  spot: SeatSpot;
  lost: number;
  delay: number;
  seed: number;
}) {
  const { x, y, size } = spot.stamp;
  const r = size * 0.5;
  if (lost === 0)
    return (
      <Stroke
        d={loop(x, y, r * 1.22, r * 1.12, seed)}
        width={Math.max(2.2, size * 0.055)}
        delay={delay}
        color={ink.green}
      />
    );
  return (
    <Stroke
      d={`M${x - r * 1.25} ${y + r * 0.42}Q${x - r * 0.2} ${y + r * 0.3} ${x + r * 1.3} ${y - r * 0.5}`}
      width={Math.max(2.8, size * 0.08)}
      delay={delay}
      color={ink.vermilion}
    />
  );
}

function Struck({ spot, g }: { spot: SeatSpot; g: Geometry }) {
  const { w, h } = g.frame;
  const window = useMemo(() => path(arch(spot.x, spot.y, w, h, 4)), [spot, w, h]);
  const wash = useSharedValue(0);
  useEffect(() => {
    wash.set(withDelay(900, withTiming(0.62, { duration: 500 })));
  }, [wash]);
  return (
    <Group>
      <Path path={window} color={ink.paper} opacity={wash} />
      <Stroke
        d={`M${spot.x - w * 0.42} ${spot.y - h * 0.3}Q${spot.x} ${spot.y + 4} ${spot.x + w * 0.44} ${spot.y + h * 0.42}`}
        width={4}
        delay={900}
        color={ink.vermilion}
      />
      <Stroke
        d={`M${spot.x + w * 0.42} ${spot.y - h * 0.28}Q${spot.x - 3} ${spot.y} ${spot.x - w * 0.44} ${spot.y + h * 0.42}`}
        width={4}
        delay={1100}
        color={ink.vermilion}
      />
    </Group>
  );
}

function Pointer({
  g,
  angle,
  idle,
}: {
  g: Geometry;
  angle: number | null;
  idle: SharedValue<number>;
}) {
  const turn = useSharedValue(angle ?? 90);
  const shown = useSharedValue(0);
  const total = useRef(angle ?? 90);
  useEffect(() => {
    shown.set(withTiming(angle === null ? 0 : 1, { duration: 260 }));
    if (angle === null) return;
    const delta = ((((angle - total.current) % 360) + 540) % 360) - 180;
    total.current += delta;
    turn.set(withSpring(total.current, { duration: 900, dampingRatio: 0.42 }));
  }, [turn, shown, angle]);
  const R = g.radius;
  const shape = useMemo(
    () =>
      path(
        `M${g.cx + R + 27} ${g.cy}L${g.cx + R + 6} ${g.cy - 11}L${g.cx + R + 11} ${g.cy}L${g.cx + R + 6} ${g.cy + 11}Z` +
          circle(g.cx + R - 12.5, g.cy, 3.6),
      ),
    [g, R],
  );
  const transform = useDerivedValue(() => [
    { rotate: ((turn.value + Math.sin(idle.value * Math.PI * 4) * 1.6) * Math.PI) / 180 },
  ]);
  return (
    <Group transform={transform} origin={vec(g.cx, g.cy)} opacity={shown}>
      <Path path={shape} color={ink.vermilion} />
      <Path
        path={shape}
        style="stroke"
        strokeWidth={0.8}
        color="rgba(90, 14, 6, 0.8)"
        strokeJoin="round"
      />
    </Group>
  );
}

function Round({
  g,
  seats,
  outcome,
  fading,
  faces,
}: {
  g: Geometry;
  seats: SeatInk[];
  outcome: { lost: number; delay: number } | null;
  fading: boolean;
  faces: Faces;
}) {
  const shown = useSharedValue(1);
  useEffect(() => {
    if (fading) shown.set(withTiming(0, { duration: 360 }));
  }, [shown, fading]);
  const fonts = useMemo(
    () => g.seats.map((spot) => Skia.Font(faces.slab, spot.stamp.size * 0.5)),
    [g, faces],
  );
  return (
    <Group opacity={shown}>
      {outcome && <Outcome g={g} lost={outcome.lost} delay={outcome.delay} faces={faces} />}
      {seats.map((seat, index) => {
        const spot = g.seats[index];
        return (
          <Group key={seat.id}>
            <Imprint
              x={spot.stamp.x}
              y={spot.stamp.y}
              size={spot.stamp.size}
              value={seat.bid}
              delay={seat.stampDelay}
              seed={index * 7 + 3}
              font={fonts[index]}
            />
            <Tally spot={spot} count={seat.taken} delay={seat.tallyDelay} seed={index + 1} />
            {seat.verdict && (
              <Verdict
                spot={spot}
                lost={seat.verdict.lost}
                delay={seat.verdict.delay}
                seed={index}
              />
            )}
          </Group>
        );
      })}
    </Group>
  );
}

export const Ink = memo(function Ink({
  g,
  seats,
  angle,
  round,
  match,
  outcome,
  fading,
  idle,
}: {
  g: Geometry;
  seats: SeatInk[];
  outcome: { lost: number; delay: number } | null;
  angle: number | null;
  round: string;
  match: string;
  fading: boolean;
  idle: SharedValue<number>;
}) {
  const faces = useFaces();
  return (
    <Canvas style={styles.fill} pointerEvents="none">
      <Pointer g={g} angle={angle} idle={idle} />
      <Round key={round} g={g} seats={seats} outcome={outcome} fading={fading} faces={faces} />
      {seats.map((seat, index) => (
        <Group key={`${match}:${seat.id}`}>
          {g.seats[index].frame && (
            <TurnRing spot={g.seats[index]} g={g} on={seat.turn} idle={idle} />
          )}
          {seat.out && g.seats[index].frame && <Struck spot={g.seats[index]} g={g} />}
          <Seals spot={g.seats[index]} seat={seat} index={index} />
        </Group>
      ))}
    </Canvas>
  );
});

export function StampTool({
  size,
  label,
  tint = label === "high" ? ink.vermilion : ink.ultramarine,
  lift,
}: {
  size: number;
  label: number | "high" | "low" | "tick";
  tint?: string;
  lift: SharedValue<number>;
}) {
  const faces = useFaces();
  const pad = size * 0.5;
  const box = size + pad * 2;
  const c = box / 2;
  const r = size / 2;
  const by = c + r * 0.2;
  const br = r * 0.9;
  const kx = c;
  const ky = c - r * 0.24;
  const kr = r * 0.72;
  const font = useMemo(() => Skia.Font(faces.slab, size * 0.47), [faces, size]);
  const text = typeof label === "number" ? String(label) : "";
  const at = centred(font, text, kx, ky);
  const glyph = useMemo(
    () =>
      typeof label === "number"
        ? null
        : path(
            label === "tick" ? tick(kx, ky, r * 0.36) : arrow(kx, ky, r * 0.4, label === "high"),
          ),
    [label, kx, ky, r],
  );
  const grain = useMemo(
    () => path([0.3, 0.52, 0.72, 0.9].map((k) => circle(kx, ky, kr * k)).join("")),
    [kx, ky, kr],
  );
  const neck = useMemo(
    () =>
      path(
        `M${kx - kr * 0.74} ${ky}L${c - br * 0.56} ${by - br * 0.1}` +
          `A${br * 0.56} ${br * 0.56} 0 0 0 ${c + br * 0.56} ${by - br * 0.1}L${kx + kr * 0.74} ${ky}Z`,
      ),
    [kx, ky, kr, c, by, br],
  );
  const cast = useDerivedValue(() => [
    { translateX: r * 0.1 + lift.value * r * 0.4 },
    { translateY: r * 0.16 + lift.value * r * 0.62 },
    { scale: 1 - lift.value * 0.06 },
  ]);
  const soft = useDerivedValue(() => 0.55 - lift.value * 0.22);
  return (
    <Canvas style={{ width: box, height: box, margin: -pad }} pointerEvents="none">
      <Group transform={cast} origin={vec(c, by)} opacity={soft}>
        <Circle cx={c} cy={by + r * 0.06} r={br * 1.04} color={ink.shadow}>
          <BlurMask blur={r * 0.2} style="normal" />
        </Circle>
      </Group>
      <Circle cx={c} cy={by + r * 0.13} r={br} color="#15100e" />
      <Circle
        cx={c}
        cy={by + r * 0.13}
        r={br * 0.95}
        style="stroke"
        strokeWidth={r * 0.09}
        color={tint}
      />
      <Circle cx={c} cy={by} r={br}>
        <SweepGradient
          c={vec(c, by)}
          colors={["#7d5a14", "#f4d98a", "#b08326", "#5f430e", "#e8c566", "#7d5a14"]}
        />
      </Circle>
      <Circle
        cx={c}
        cy={by}
        r={br}
        style="stroke"
        strokeWidth={0.9}
        color="rgba(46, 28, 6, 0.75)"
      />
      <Circle
        cx={c}
        cy={by}
        r={br * 0.8}
        style="stroke"
        strokeWidth={0.8}
        color="rgba(60, 38, 8, 0.45)"
      />
      <Path path={neck}>
        <RadialGradient c={vec(kx - kr * 0.4, ky)} r={kr * 1.9} colors={["#8a5529", "#3b2110"]} />
      </Path>
      <Circle cx={kx + r * 0.07} cy={ky + r * 0.14} r={kr * 1.02} color="rgba(30, 14, 2, 0.5)">
        <BlurMask blur={r * 0.09} style="normal" />
      </Circle>
      <Circle cx={kx} cy={ky + r * 0.07} r={kr} color="#4f2c12" />
      <Circle cx={kx} cy={ky} r={kr}>
        <RadialGradient
          c={vec(kx - kr * 0.45, ky - kr * 0.55)}
          r={kr * 1.8}
          colors={["#f0cb96", "#c98a4b", "#84501f"]}
          positions={[0, 0.5, 1]}
        />
      </Circle>
      <Path path={grain} style="stroke" strokeWidth={0.7} color="rgba(96, 52, 18, 0.3)" />
      <Circle
        cx={kx}
        cy={ky}
        r={kr}
        style="stroke"
        strokeWidth={1}
        color="rgba(66, 34, 10, 0.65)"
      />
      <Circle cx={kx} cy={ky} r={kr * 0.74} color="#f6eed8" />
      <Circle cx={kx} cy={ky} r={kr * 0.74} style="stroke" strokeWidth={kr * 0.08} color={tint} />
      <Circle
        cx={kx}
        cy={ky}
        r={kr * 0.82}
        style="stroke"
        strokeWidth={0.8}
        color="rgba(60, 30, 8, 0.5)"
      />
      {glyph ? (
        <Path path={glyph} color={tint} />
      ) : (
        <Text text={text} font={font} x={at.x} y={at.y} color={tint} />
      )}
      <Oval
        x={kx - kr * 0.8}
        y={ky - kr * 0.86}
        width={kr * 0.8}
        height={kr * 0.36}
        color="rgba(255, 250, 238, 0.5)"
        transform={[{ rotate: -0.65 }]}
        origin={vec(kx - kr * 0.4, ky - kr * 0.68)}
      >
        <BlurMask blur={r * 0.08} style="normal" />
      </Oval>
    </Canvas>
  );
}

export function Socket({ size, label }: { size: number; label: number }) {
  const faces = useFaces();
  const c = size / 2;
  const r = size / 2;
  const font = useMemo(() => Skia.Font(faces.slab, size * 0.47), [faces, size]);
  const at = centred(font, String(label), c, c);
  const cross = useMemo(
    () =>
      path(
        `M${c - r * 0.62} ${c - r * 0.55}Q${c - r * 0.05} ${c + r * 0.05} ${c + r * 0.66} ${c + r * 0.6}` +
          `M${c + r * 0.6} ${c - r * 0.6}Q${c + r * 0.05} ${c - r * 0.02} ${c - r * 0.64} ${c + r * 0.62}`,
      ),
    [c, r],
  );
  return (
    <Canvas style={{ width: size, height: size }} pointerEvents="none">
      <Circle cx={c + r * 0.04} cy={c + r * 0.07} r={r * 0.8} color="rgba(43, 24, 6, 0.28)">
        <BlurMask blur={r * 0.08} style="normal" />
      </Circle>
      <Circle cx={c} cy={c} r={r * 0.8} color="#eadfc3" />
      <Circle
        cx={c}
        cy={c}
        r={r * 0.8}
        style="stroke"
        strokeWidth={1.4}
        color={ink.sepia}
        opacity={0.8}
      />
      <Circle
        cx={c}
        cy={c}
        r={r * 0.68}
        style="stroke"
        strokeWidth={0.8}
        color={ink.sepia}
        opacity={0.5}
      />
      <Text text={String(label)} font={font} x={at.x} y={at.y} color={ink.sepia} opacity={0.78} />
      <Path
        path={cross}
        style="stroke"
        strokeWidth={r * 0.1}
        strokeCap="round"
        color={ink.vermilion}
        opacity={0.88}
      />
    </Canvas>
  );
}

export function AceMark({ mode, size }: { mode: "high" | "low"; size: number }) {
  const c = size / 2;
  const color = mode === "high" ? ink.vermilion : ink.ultramarine;
  const glyph = useMemo(() => path(arrow(c, c, size * 0.2, mode === "high")), [c, size, mode]);
  return (
    <Canvas
      style={{
        width: size,
        height: size,
        transform: [{ rotate: mode === "high" ? "-9deg" : "8deg" }],
      }}
      pointerEvents="none"
    >
      <Worn x={c} y={c} r={c} strength={0.6}>
        <Circle cx={c} cy={c} r={size * 0.42} color="rgba(251, 246, 233, 0.82)" />
        <Circle
          cx={c}
          cy={c}
          r={size * 0.42}
          style="stroke"
          strokeWidth={size * 0.075}
          color={color}
        />
        <Circle
          cx={c}
          cy={c}
          r={size * 0.335}
          style="stroke"
          strokeWidth={size * 0.022}
          color={color}
        />
        <Path path={glyph} color={color} />
      </Worn>
    </Canvas>
  );
}

export function useIdle() {
  const idle = useSharedValue(0);
  useEffect(() => {
    idle.set(withRepeat(withTiming(1, { duration: 5200, easing: Easing.linear }), -1));
  }, [idle]);
  return idle;
}

const styles = StyleSheet.create({
  fill: { position: "absolute", left: 0, top: 0, right: 0, bottom: 0 },
});
