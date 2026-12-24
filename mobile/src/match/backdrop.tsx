import {
  Atlas,
  Canvas,
  Circle,
  FilterMode,
  Group,
  Image,
  LinearGradient,
  MipmapMode,
  Path,
  RadialGradient,
  Rect,
  rect,
  Skia,
  SweepGradient,
  useRSXformBuffer,
  vec,
} from "@shopify/react-native-skia";
import { memo, useMemo } from "react";
import { StyleSheet } from "react-native";
import Animated, {
  useAnimatedReaction,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  type SharedValue,
} from "react-native-reanimated";
import { drift, slow } from "../clock";
import { chairColors, colors, fade, ink } from "../theme";
import { CROWN_MS, type Fx } from "./fx";
import type { Geometry } from "./layout";
import { MOTE, textures } from "./sprites";

function Arc({
  g,
  spot,
  seats,
  color,
  turn,
  out,
}: {
  g: Geometry;
  spot: Geometry["seats"][number];
  seats: number;
  color: string;
  turn: SharedValue<number>;
  out: SharedValue<number>;
}) {
  const path = useMemo(() => {
    const middle = Math.atan2(spot.dy, spot.dx);
    const span = (2 * Math.PI) / seats - 0.2;
    const at = (angle: number) =>
      `${(g.cx + Math.cos(angle) * g.radius).toFixed(1)} ${(g.cy + Math.sin(angle) * g.radius).toFixed(1)}`;
    return `M${at(middle - span / 2)} A${g.radius} ${g.radius} 0 0 1 ${at(middle + span / 2)}`;
  }, [g, spot, seats]);
  const tint = useDerivedValue(() => (out.value ? colors.ash : color));
  const opacity = useDerivedValue(() => 0.55 + 0.45 * turn.value);
  const width = useDerivedValue(() => 8 + turn.value * (5 + 2 * Math.sin(drift.value * 6)));
  return (
    <Path
      path={path}
      style="stroke"
      strokeWidth={width}
      strokeCap="round"
      color={tint}
      opacity={opacity}
    />
  );
}

function Trail({
  slot,
  color,
  width,
}: {
  slot: Fx["trail"][number];
  color: string;
  width: number;
}) {
  const shape = (scale: number) => () => {
    "worklet";
    const vx = slot.hx.value - slot.tx.value;
    const vy = slot.hy.value - slot.ty.value;
    const length = Math.hypot(vx, vy);
    if (length < 3 || slot.a.value === 0) return "M0 0";
    const nx = (-vy / length) * width * scale;
    const ny = (vx / length) * width * scale;
    const hx = slot.hx.value;
    const hy = slot.hy.value;
    return `M${slot.tx.value} ${slot.ty.value}L${hx + nx} ${hy + ny}L${hx - nx} ${hy - ny}Z`;
  };
  const wide = useDerivedValue(shape(1));
  const thin = useDerivedValue(shape(0.45));
  return (
    <>
      <Path path={wide} color={color} opacity={slot.a} />
      <Path path={thin} color={fade(colors.white, 0.7)} opacity={slot.a} />
    </>
  );
}

function Burst({
  slot,
  color,
  width,
}: {
  slot: Fx["burst"][number];
  color: string;
  width: number;
}) {
  const move = useDerivedValue(() => [{ translateX: slot.x.value }, { translateY: slot.y.value }]);
  const fade = useDerivedValue(() => (slot.p.value >= 1 ? 0 : 1 - slot.p.value * slot.p.value));
  const rays = useDerivedValue(() => {
    const p = slot.p.value;
    if (p >= 1) return "M0 0";
    const gap = width * (0.1 + 0.16 * p);
    const length = width * 0.18 * (1 - p);
    let path = "";
    for (let index = 0; index < 8; index++) {
      const angle = (index * Math.PI) / 4 + 0.3;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const x = cos * (width * 0.5 + gap);
      const y = sin * (width * 0.8 + gap);
      path += `M${x} ${y}L${x + cos * length} ${y + sin * length}`;
    }
    return path;
  });
  return (
    <Group transform={move} opacity={fade}>
      <Path path={rays} style="stroke" strokeWidth={width * 0.06} strokeCap="round" color={color} />
    </Group>
  );
}

function rise(progress: number) {
  "worklet";
  const grow = Math.min(1, (progress * CROWN_MS) / 110);
  return grow + Math.sin(grow * Math.PI) * 0.25;
}

function fall(progress: number) {
  "worklet";
  return Math.max(0, Math.min(1, ((1 - progress) * CROWN_MS - 190) / 380));
}

const HAZE = [0.2, 0.13, 0];
const PAUSE = fade(colors.white, 0.9);
const STARS = Array.from({ length: 12 }, (_, index) => ({
  angle: (index * Math.PI) / 6 + ((index * 7) % 3) * 0.12,
  reach: 0.78 + ((index * 37) % 50) / 100,
  size: 12 + ((index * 5) % 4) * 3.5,
  spin: (index % 2 ? 1 : -1) * (1.2 + (index % 3) * 0.7),
}));

function Star({ g, star, win }: { g: Geometry; star: (typeof STARS)[number]; win: Fx["win"] }) {
  const path = useMemo(() => {
    const corners = Array.from({ length: 8 }, (_, corner) => {
      const angle = (corner * Math.PI) / 4;
      const size = star.size * g.u * (corner % 2 ? 0.4 : 1);
      return `${Math.cos(angle) * size} ${Math.sin(angle) * size}`;
    });
    return `M${corners.join("L")}Z`;
  }, [g.u, star]);
  const move = useDerivedValue(() => {
    const p = win.p.value;
    const left = 1 - Math.min(1, (p * CROWN_MS) / 520);
    const out = 1 - left * left * left;
    const far = 60 * g.u + (star.reach * g.radius - 60 * g.u) * out + 14 * g.u * p;
    return [
      { translateX: Math.cos(star.angle) * far },
      { translateY: Math.sin(star.angle) * far },
      { rotate: star.spin * (0.5 + p * 1.6) },
      { scale: rise(p) * fall(p) },
    ];
  });
  const edge = useDerivedValue(() => 6 / Math.max(0.1, rise(win.p.value)));
  return (
    <Group transform={move}>
      <Path path={path} style="stroke" strokeWidth={edge} strokeJoin="round" color={ink} />
      <Path path={path} />
    </Group>
  );
}

function Win({ g, tints, win }: { g: Geometry; tints: string[]; win: Fx["win"] }) {
  const color = useDerivedValue(() => tints[win.seat.value]);
  const shown = useDerivedValue(() => (win.p.value < 1 ? 1 : 0));
  return (
    <Group transform={[{ translateX: g.cx }, { translateY: g.cy }]} color={color} opacity={shown}>
      {STARS.map((star, index) => (
        <Star key={index} g={g} star={star} win={win} />
      ))}
    </Group>
  );
}

const CLEAR = fade(ink, 0);

function Sweep({
  g,
  left,
  color,
  width,
}: {
  g: Geometry;
  left: SharedValue<number>;
  color: SharedValue<string>;
  width: SharedValue<number>;
}) {
  const radius = g.radius - 26 * g.u;
  const shown = useDerivedValue(() => (left.value > 0 ? 1 : 0));
  const colors = useDerivedValue(() => [color.value, color.value, CLEAR, CLEAR]);
  const positions = useDerivedValue(() => [0, left.value, left.value, 1]);
  const cap = useDerivedValue(() => width.value / 2);
  const x = useDerivedValue(() => radius * Math.cos(left.value * 2 * Math.PI));
  const y = useDerivedValue(() => radius * Math.sin(left.value * 2 * Math.PI));
  return (
    <Group
      transform={[{ translateX: g.cx }, { translateY: g.cy }, { rotate: -Math.PI / 2 }]}
      opacity={shown}
    >
      <Circle cx={0} cy={0} r={radius} style="stroke" strokeWidth={width}>
        <SweepGradient c={vec(0, 0)} colors={colors} positions={positions} />
      </Circle>
      <Circle cx={radius} cy={0} r={cap} color={color} />
      <Circle cx={x} cy={y} r={cap} color={color} />
    </Group>
  );
}

const MOTES = Array.from({ length: 26 }, (_, index) => ({
  x: ((index * 149) % 97) / 97,
  y: ((index * 61) % 89) / 89,
  size: 3 + ((index * 29) % 8),
  speed: 7 + ((index * 17) % 13),
  phase: index * 1.7,
}));

const MOTE_SPRITES = MOTES.map(() => rect(0, 0, MOTE, MOTE));
const SMOOTH = { filter: FilterMode.Linear, mipmap: MipmapMode.Linear };

export function Sky({ width, height }: { width: number; height: number }) {
  const motes = useRSXformBuffer(MOTES.length, (form, index) => {
    "worklet";
    const mote = MOTES[index];
    const time = drift.value;
    const span = height + 40;
    const x = mote.x * width + Math.sin(time * 0.5 + mote.phase) * 14;
    const y = height + 20 - ((mote.y * span + time * mote.speed) % span);
    const size = mote.size * (0.55 + 0.45 * Math.sin(time * 1.6 + mote.phase));
    form.set((size * 2) / MOTE, 0, x - size, y - size);
  });
  return (
    <>
      <Rect x={0} y={0} width={width} height={height}>
        <LinearGradient
          start={vec(0, 0)}
          end={vec(0, height)}
          colors={[colors.night, colors.dusk, colors.violet, colors.night]}
          positions={[0, 0.34, 0.6, 1]}
        />
      </Rect>
      <Circle cx={width * 0.02} cy={height * 0.7} r={width * 0.9}>
        <RadialGradient
          c={vec(width * 0.02, height * 0.7)}
          r={width * 0.9}
          colors={HAZE.map((alpha) => fade(colors.skyPink, alpha))}
          positions={[0, 0.42, 1]}
        />
      </Circle>
      <Circle cx={width} cy={height * 0.1} r={width * 0.93}>
        <RadialGradient
          c={vec(width, height * 0.1)}
          r={width * 0.93}
          colors={HAZE.map((alpha) => fade(colors.skyBlue, alpha))}
          positions={[0, 0.42, 1]}
        />
      </Circle>
      <Atlas
        image={textures.mote}
        sprites={MOTE_SPRITES}
        transforms={motes}
        sampling={SMOOTH}
        opacity={0.6}
      />
    </>
  );
}

export const Backdrop = memo(function Backdrop({
  g,
  fx,
  chairs,
}: {
  g: Geometry;
  fx: Fx;
  chairs: string;
}) {
  const tints = useMemo(() => chairColors(chairs), [chairs]);
  const mark = g.radius * 0.5;
  const markSpin = useDerivedValue(() => [
    { translateX: g.cx },
    { translateY: g.cy },
    { rotate: Math.sin(drift.value * 0.4) * 0.2 },
    { scale: 1 + 0.04 * Math.sin(drift.value * 1.3) },
  ]);
  const timer = useSharedValue(0);
  useAnimatedReaction(
    () => slow.value,
    () => timer.set(fx.timer.get()),
  );
  const timerColor = useDerivedValue(() =>
    fx.urgent.value ? colors.warn : (tints[fx.timerSeat.value] ?? PAUSE),
  );
  const timerWidth = useDerivedValue(
    () => (11 + 5 * fx.urgent.value * Math.abs(Math.sin(drift.value * 7))) * g.u,
  );
  const rim = useSharedValue(ink);
  const timerRim = useDerivedValue(() => timerWidth.value + 7 * g.u);
  const timerTrack = useDerivedValue(() => (timer.value > 0 ? 0.6 : 0));
  const halo = useDerivedValue(() => 0.5 + 0.12 * Math.sin(drift.value * 1.1) + 0.3 * fx.hot.value);
  const hot = useDerivedValue(() => 0.16 * fx.hot.value);
  const centre = vec(g.cx, g.cy);
  const floor = useMemo(() => {
    const radius = g.radius - 9 * g.u;
    return Skia.Path.MakeFromSVGString(
      `M${g.cx - radius} ${g.cy}A${radius} ${radius} 0 1 0 ${g.cx + radius} ${g.cy}A${radius} ${radius} 0 1 0 ${g.cx - radius} ${g.cy}Z`,
    )!;
  }, [g]);

  return (
    <Canvas opaque style={StyleSheet.absoluteFill} pointerEvents="none">
      <Sky width={g.width} height={g.height} />
      <Rect x={0} y={g.floor - 262 * g.u} width={g.width} height={g.height}>
        <LinearGradient
          start={vec(0, g.floor - 262 * g.u)}
          end={vec(0, g.height)}
          colors={[fade(ink, 0), fade(ink, 0.85)]}
        />
      </Rect>
      <Circle c={centre} r={g.radius + 110 * g.u} opacity={halo}>
        <RadialGradient
          c={centre}
          r={g.radius + 110 * g.u}
          colors={[colors.glow, colors.glow, fade(colors.glow, 0.4), fade(colors.glow, 0)]}
          positions={[0, g.radius / (g.radius + 110 * g.u), 0.82, 1]}
        />
      </Circle>
      <Circle cx={g.cx} cy={g.cy + 12 * g.u} r={g.radius + 11 * g.u} color={ink} />
      <Circle c={centre} r={g.radius + 11 * g.u} color={ink} />
      <Group clip={floor}>
        <Circle c={centre} r={g.radius}>
          <RadialGradient
            c={vec(g.cx, g.cy + g.radius * 0.15)}
            r={g.radius * 1.05}
            colors={[colors.floorLight, colors.floor, colors.dusk]}
            positions={[0, 0.72, 1]}
          />
        </Circle>
        <Circle
          cx={g.cx}
          cy={g.cy - 14 * g.u}
          r={g.radius + 2 * g.u}
          style="stroke"
          strokeWidth={30 * g.u}
          color={fade(ink, 0.42)}
        />
        <Circle
          c={centre}
          r={g.radius - 26 * g.u}
          style="stroke"
          strokeWidth={3}
          color={fade(colors.white, 0.1)}
        />
      </Group>
      <Group transform={markSpin}>
        <Image
          image={textures.mark}
          x={-mark}
          y={-mark}
          width={mark * 2}
          height={mark * 2}
          sampling={SMOOTH}
          opacity={0.07}
        />
      </Group>
      <Circle c={centre} r={g.radius - 9 * g.u} color={colors.white} opacity={hot} />
      {g.seats.map((spot, seat) => (
        <Arc
          key={seat}
          g={g}
          spot={spot}
          seats={g.seats.length}
          color={tints[seat]}
          turn={fx.turn[seat]}
          out={fx.out[seat]}
        />
      ))}
      <Circle
        c={centre}
        r={g.radius - 26 * g.u}
        style="stroke"
        strokeWidth={18 * g.u}
        color={ink}
        opacity={timerTrack}
      />
      <Sweep g={g} left={timer} color={rim} width={timerRim} />
      <Sweep g={g} left={timer} color={timerColor} width={timerWidth} />
      <Win g={g} tints={tints} win={fx.win} />
      {g.seats.map((_, seat) => (
        <Trail key={seat} slot={fx.trail[seat]} color={tints[seat]} width={g.trickW * 0.42} />
      ))}
      {g.seats.map((_, seat) => (
        <Burst key={seat} slot={fx.burst[seat]} color={tints[seat]} width={g.trickW} />
      ))}
    </Canvas>
  );
});

const PIECES = Array.from({ length: 9 }, (_, index) => ({
  angle: -Math.PI / 2 + (index - 4) * 0.42 + ((index * 7) % 3) * 0.1,
  speed: 90 + ((index * 37) % 70),
  spin: (index % 2 ? 1 : -1) * (5 + (index % 4) * 2),
  size: 4.5 + ((index * 5) % 4),
}));

function Shards({ slot }: { slot: Fx["shards"][number] }) {
  const path = useDerivedValue(() => {
    const p = slot.p.value;
    if (p >= 1) return "M0 0";
    const time = p * 0.72;
    const scale = slot.size.value;
    let out = "";
    for (const piece of PIECES) {
      const cx = slot.x.value + Math.cos(piece.angle) * piece.speed * time * scale;
      const cy =
        slot.y.value + (Math.sin(piece.angle) * piece.speed * time + 330 * time * time) * scale;
      const turn = piece.spin * time;
      const size = piece.size * scale * (1 - p * 0.4);
      for (let corner = 0; corner < 3; corner++) {
        const angle = turn + (corner * Math.PI * 2) / 3;
        out += `${corner ? "L" : "M"}${cx + Math.cos(angle) * size} ${cy + Math.sin(angle) * size * 1.3}`;
      }
      out += "Z";
    }
    return out;
  });
  const fade = useDerivedValue(() => (slot.p.value >= 1 ? 0 : 1 - slot.p.value ** 4));
  const ring = useDerivedValue(() => (10 + 34 * slot.p.value) * slot.size.value);
  const stroke = useDerivedValue(() => 6 * Math.max(0, 1 - slot.p.value * 2.2));
  return (
    <Group opacity={fade}>
      <Circle
        cx={slot.x}
        cy={slot.y}
        r={ring}
        style="stroke"
        strokeWidth={stroke}
        color={colors.white}
      />
      <Path path={path} style="stroke" strokeWidth={5} strokeJoin="round" color={ink} />
      <Path path={path} color={colors.heart} />
    </Group>
  );
}

export const Sparks = memo(function Sparks({ fx }: { fx: Fx }) {
  const { shards } = fx;
  const flying = useDerivedValue(() => (shards.some((slot) => slot.p.value < 1) ? 1 : 0));
  const show = useAnimatedStyle(() => ({ opacity: flying.value }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, show]} pointerEvents="none">
      <Canvas style={StyleSheet.absoluteFill}>
        {shards.map((slot, index) => (
          <Shards key={index} slot={slot} />
        ))}
      </Canvas>
    </Animated.View>
  );
});
