import {
  Canvas,
  Circle,
  Group,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Skia,
  usePathValue,
  vec,
} from "@shopify/react-native-skia";
import { memo, useMemo } from "react";
import { StyleSheet } from "react-native";
import { useDerivedValue, type SharedValue } from "react-native-reanimated";
import { ambient as clock } from "../clock";
import { chairColors, colors, fade, ink } from "../theme";
import { CROWN_MS, type Fx } from "./fx";
import type { Geometry } from "./layout";

function star(points: number, outer: number, inner: number) {
  let path = "";
  for (let index = 0; index < points * 2; index++) {
    const angle = (index * Math.PI) / points;
    const radius = index % 2 ? inner : outer;
    path += `${index ? "L" : "M"}${(Math.cos(angle) * radius).toFixed(1)} ${(Math.sin(angle) * radius).toFixed(1)}`;
  }
  return `${path}Z`;
}

function Arc({
  g,
  spot,
  seats,
  color,
  turn,
  clock,
}: {
  g: Geometry;
  spot: Geometry["seats"][number];
  seats: number;
  color: string;
  turn: SharedValue<number>;
  clock: SharedValue<number>;
}) {
  const path = useMemo(() => {
    const middle = Math.atan2(spot.dy, spot.dx);
    const span = (2 * Math.PI) / seats - 0.2;
    const at = (angle: number) =>
      `${(g.cx + Math.cos(angle) * g.radius).toFixed(1)} ${(g.cy + Math.sin(angle) * g.radius).toFixed(1)}`;
    return `M${at(middle - span / 2)} A${g.radius} ${g.radius} 0 0 1 ${at(middle + span / 2)}`;
  }, [g, spot, seats]);
  const opacity = useDerivedValue(() => 0.55 + 0.45 * turn.value);
  const width = useDerivedValue(() => 8 + turn.value * (5 + 2 * Math.sin(clock.value * 6)));
  return (
    <Path
      path={path}
      style="stroke"
      strokeWidth={width}
      strokeCap="round"
      color={color}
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

function Win({
  g,
  color,
  progress,
}: {
  g: Geometry;
  color: string;
  progress: SharedValue<number>;
}) {
  const stars = useDerivedValue(() => {
    const p = progress.value;
    if (p >= 1) return "M0 0";
    const left = 1 - Math.min(1, (p * CROWN_MS) / 520);
    const out = 1 - left * left * left;
    const scale = rise(p) * fall(p) * g.u;
    let path = "";
    for (const star of STARS) {
      const far = 60 * g.u + (star.reach * g.radius - 60 * g.u) * out + 14 * g.u * p;
      const x = Math.cos(star.angle) * far;
      const y = Math.sin(star.angle) * far;
      const turn = star.spin * (0.5 + p * 1.6);
      for (let corner = 0; corner < 8; corner++) {
        const angle = turn + (corner * Math.PI) / 4;
        const size = star.size * scale * (corner % 2 ? 0.4 : 1);
        path += `${corner ? "L" : "M"}${x + Math.cos(angle) * size} ${y + Math.sin(angle) * size}`;
      }
      path += "Z";
    }
    return path;
  });
  const edge = useDerivedValue(() => 6 * fall(progress.value));
  return (
    <Group transform={[{ translateX: g.cx }, { translateY: g.cy }]}>
      <Path path={stars} style="stroke" strokeWidth={edge} strokeJoin="round" color={ink} />
      <Path path={stars} color={color} />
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

export function Sky({ width, height }: { width: number; height: number }) {
  const sparks = usePathValue((path) => {
    "worklet";
    const time = clock.value;
    const span = height + 40;
    for (const mote of MOTES) {
      const y = height + 20 - ((mote.y * span + time * mote.speed) % span);
      const x = mote.x * width + Math.sin(time * 0.5 + mote.phase) * 14;
      const size = mote.size * (0.55 + 0.45 * Math.sin(time * 1.6 + mote.phase));
      path
        .moveTo(x, y - size)
        .quadTo(x, y, x + size, y)
        .quadTo(x, y, x, y + size)
        .quadTo(x, y, x - size, y)
        .quadTo(x, y, x, y - size)
        .close();
    }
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
      <Path path={sparks} color={colors.lilac} opacity={0.6} />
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
  const mark = useMemo(() => star(4, g.radius * 0.5, g.radius * 0.13), [g.radius]);
  const timerPath = useMemo(() => {
    const radius = g.radius - 26 * g.u;
    return `M${g.cx} ${g.cy - radius}A${radius} ${radius} 0 1 1 ${g.cx - 0.01} ${g.cy - radius}`;
  }, [g]);

  const markSpin = useDerivedValue(() => [
    { translateX: g.cx },
    { translateY: g.cy },
    { rotate: Math.sin(clock.value * 0.4) * 0.2 },
    { scale: 1 + 0.04 * Math.sin(clock.value * 1.3) },
  ]);
  const timerColor = useDerivedValue(() =>
    fx.urgent.value ? colors.warn : (tints[fx.timerSeat.value] ?? PAUSE),
  );
  const timerWidth = useDerivedValue(
    () => (11 + 5 * fx.urgent.value * Math.abs(Math.sin(clock.value * 7))) * g.u,
  );
  const timerRim = useDerivedValue(() => timerWidth.value + 7 * g.u);
  const timerTrack = useDerivedValue(() => (fx.timer.value > 0 ? 0.6 : 0));
  const halo = useDerivedValue(() => 0.5 + 0.12 * Math.sin(clock.value * 1.1) + 0.3 * fx.hot.value);
  const hot = useDerivedValue(() => 0.16 * fx.hot.value);
  const centre = vec(g.cx, g.cy);
  const floor = useMemo(() => {
    const radius = g.radius - 9 * g.u;
    return Skia.Path.MakeFromSVGString(
      `M${g.cx - radius} ${g.cy}A${radius} ${radius} 0 1 0 ${g.cx + radius} ${g.cy}A${radius} ${radius} 0 1 0 ${g.cx - radius} ${g.cy}Z`,
    )!;
  }, [g]);

  return (
    <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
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
        <Path path={mark} color={fade(colors.white, 0.07)} />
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
          clock={clock}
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
      <Path
        path={timerPath}
        style="stroke"
        strokeWidth={timerRim}
        strokeCap="round"
        color={ink}
        start={0}
        end={fx.timer}
      />
      <Path
        path={timerPath}
        style="stroke"
        strokeWidth={timerWidth}
        strokeCap="round"
        color={timerColor}
        start={0}
        end={fx.timer}
      />
      {g.seats.map((_, seat) => (
        <Win key={seat} g={g} color={tints[seat]} progress={fx.win[seat]} />
      ))}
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
  return (
    <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
      {fx.shards.map((slot, index) => (
        <Shards key={index} slot={slot} />
      ))}
    </Canvas>
  );
});
