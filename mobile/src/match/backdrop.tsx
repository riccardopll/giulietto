import {
  BlurMask,
  Canvas,
  Circle,
  DashPathEffect,
  Group,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Skia,
  vec,
} from "@shopify/react-native-skia";
import { useMemo } from "react";
import { StyleSheet } from "react-native";
import { useDerivedValue, useFrameCallback, type SharedValue } from "react-native-reanimated";
import { colors, ink } from "../theme";
import type { Fx } from "./fx";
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
  const width = useDerivedValue(() => 8 + turn.value * (4 + 2 * Math.sin(clock.value * 6)));
  const halo = useDerivedValue(() => turn.value * (0.65 + 0.25 * Math.sin(clock.value * 6)));
  return (
    <>
      <Path
        path={path}
        style="stroke"
        strokeWidth={22}
        strokeCap="round"
        color={color}
        opacity={halo}
      >
        <BlurMask blur={12} style="normal" />
      </Path>
      <Path
        path={path}
        style="stroke"
        strokeWidth={width}
        strokeCap="round"
        color={color}
        opacity={opacity}
      />
    </>
  );
}

function Sun({
  spot,
  u,
  color,
  turn,
  clock,
}: {
  spot: Geometry["seats"][number];
  u: number;
  color: string;
  turn: SharedValue<number>;
  clock: SharedValue<number>;
}) {
  const path = useMemo(() => star(12, 56 * u, 43 * u), [u]);
  const transform = useDerivedValue(() => [
    { translateX: spot.x },
    { translateY: spot.y - turn.value * 4 },
    { rotate: clock.value * 0.8 },
    { scale: turn.value },
  ]);
  return (
    <Group transform={transform}>
      <Path path={path} color={ink} transform={[{ translateY: 5 }]} />
      <Path path={path} color={color} />
    </Group>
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
      <Path path={thin} color="rgba(255,255,255,0.7)" opacity={slot.a} />
    </>
  );
}

function Burst({ slot, color, u }: { slot: Fx["burst"][number]; color: string; u: number }) {
  const flash = useMemo(() => star(10, 50 * u, 26 * u), [u]);
  const move = useDerivedValue(() => [{ translateX: slot.x.value }, { translateY: slot.y.value }]);
  const grow = useDerivedValue(() => [
    { scale: 0.7 + slot.p.value * 1.5 },
    { rotate: slot.p.value * 0.7 },
  ]);
  const fade = useDerivedValue(() => (slot.p.value >= 1 ? 0 : 1 - slot.p.value * slot.p.value));
  const radius = useDerivedValue(() => (40 + 80 * slot.p.value) * u);
  const stroke = useDerivedValue(() => 12 * (1 - slot.p.value));
  const rays = useDerivedValue(() => {
    const p = slot.p.value;
    if (p >= 1) return "M0 0";
    let path = "";
    for (let index = 0; index < 9; index++) {
      const angle = (index * Math.PI * 2) / 9 + 0.3;
      const near = (62 + 70 * p) * u;
      const far = near + 30 * (1 - p) * u;
      path += `M${Math.cos(angle) * near} ${Math.sin(angle) * near}L${Math.cos(angle) * far} ${Math.sin(angle) * far}`;
    }
    return path;
  });
  return (
    <Group transform={move} opacity={fade}>
      <Group transform={grow}>
        <Path path={flash} color={color} />
      </Group>
      <Circle cx={0} cy={0} r={radius} style="stroke" strokeWidth={stroke} color={colors.white} />
      <Path path={rays} style="stroke" strokeWidth={7} strokeCap="round" color={color} />
    </Group>
  );
}

function Win({
  g,
  color,
  progress,
  clock,
}: {
  g: Geometry;
  color: string;
  progress: SharedValue<number>;
  clock: SharedValue<number>;
}) {
  const fade = useDerivedValue(() => (progress.value >= 1 ? 0 : 1 - progress.value));
  const radius = useDerivedValue(() => g.radius + progress.value * 34 * g.u);
  const stroke = useDerivedValue(() => 10 + 26 * (1 - progress.value));
  const spikes = useDerivedValue(() => {
    const p = progress.value;
    if (p >= 1) return "M0 0";
    const grow = Math.min(1, p * 5);
    const pop = grow + Math.sin(grow * Math.PI) * 0.25;
    const shrink = p < 0.55 ? 1 : Math.max(0, 1 - (p - 0.55) / 0.4);
    const near = (118 + 14 * pop) * g.u;
    const far = near + 92 * pop * shrink * g.u;
    const half = 0.115 * shrink;
    let path = "";
    for (let index = 0; index < 14; index++) {
      const angle = (index * Math.PI) / 7 + clock.value * 0.9;
      const reach = index % 2 ? far : near + (far - near) * 0.62;
      path += `M${Math.cos(angle - half) * near} ${Math.sin(angle - half) * near}L${Math.cos(angle) * reach} ${Math.sin(angle) * reach}L${Math.cos(angle + half) * near} ${Math.sin(angle + half) * near}Z`;
    }
    return path;
  });
  return (
    <>
      <Circle
        cx={g.cx}
        cy={g.cy}
        r={radius}
        style="stroke"
        strokeWidth={stroke}
        color={color}
        opacity={fade}
      />
      <Group transform={[{ translateX: g.cx }, { translateY: g.cy }]}>
        <Path path={spikes} style="stroke" strokeWidth={9} strokeJoin="round" color={ink} />
        <Path path={spikes} color={color} />
      </Group>
    </>
  );
}

export function Backdrop({ g, fx, tints }: { g: Geometry; fx: Fx; tints: string[] }) {
  const { clock } = fx;
  useFrameCallback((frame) => {
    clock.set(frame.timeSinceFirstFrame / 1000);
  });

  const rays = useMemo(() => {
    const reach = Math.hypot(g.width, g.height);
    let path = "";
    for (let index = 0; index < 12; index++) {
      const from = (index * Math.PI) / 6;
      const to = from + Math.PI / 12;
      path += `M0 0L${Math.cos(from) * reach} ${Math.sin(from) * reach}L${Math.cos(to) * reach} ${Math.sin(to) * reach}Z`;
    }
    return path;
  }, [g]);
  const motes = useMemo(
    () =>
      Array.from({ length: 26 }, (_, index) => ({
        x: ((index * 149) % 97) / 97,
        y: ((index * 61) % 89) / 89,
        size: 3 + ((index * 29) % 8),
        speed: 7 + ((index * 17) % 13),
        phase: index * 1.7,
      })),
    [],
  );
  const mark = useMemo(() => star(4, g.radius * 0.5, g.radius * 0.13), [g.radius]);
  const timerPath = useMemo(() => {
    const radius = g.radius - 26 * g.u;
    return `M${g.cx} ${g.cy - radius}A${radius} ${radius} 0 1 1 ${g.cx - 0.01} ${g.cy - radius}`;
  }, [g]);

  const spin = useDerivedValue(() => [
    { translateX: g.cx },
    { translateY: g.cy },
    { rotate: clock.value * 0.05 },
  ]);
  const dashSpin = useDerivedValue(() => [{ rotate: -clock.value * 0.12 }]);
  const markSpin = useDerivedValue(() => [
    { translateX: g.cx },
    { translateY: g.cy },
    { rotate: Math.sin(clock.value * 0.4) * 0.2 },
    { scale: 1 + 0.04 * Math.sin(clock.value * 1.3) },
  ]);
  const sparks = useDerivedValue(() => {
    const time = clock.value;
    let path = "";
    for (const mote of motes) {
      const span = g.height + 40;
      const y = g.height + 20 - ((mote.y * span + time * mote.speed) % span);
      const x = mote.x * g.width + Math.sin(time * 0.5 + mote.phase) * 14;
      const size = mote.size * (0.55 + 0.45 * Math.sin(time * 1.6 + mote.phase));
      path += `M${x} ${y - size}Q${x} ${y} ${x + size} ${y}Q${x} ${y} ${x} ${y + size}Q${x} ${y} ${x - size} ${y}Q${x} ${y} ${x} ${y - size}Z`;
    }
    return path;
  });
  const thump = useDerivedValue(() => [{ scale: 1 + 0.018 * fx.thump.value }]);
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
      <Rect x={0} y={0} width={g.width} height={g.height}>
        <LinearGradient
          start={vec(0, 0)}
          end={vec(0, g.height)}
          colors={[colors.night, colors.dusk, "#3a1a96", colors.night]}
          positions={[0, 0.34, 0.6, 1]}
        />
      </Rect>
      <Circle
        cx={g.width * 0.02}
        cy={g.height * 0.7}
        r={g.width * 0.42}
        color="#ff3f9d"
        opacity={0.2}
      >
        <BlurMask blur={90} style="normal" />
      </Circle>
      <Circle cx={g.width} cy={g.height * 0.1} r={g.width * 0.45} color="#2aa8ff" opacity={0.2}>
        <BlurMask blur={90} style="normal" />
      </Circle>
      <Group transform={spin}>
        <Path path={rays} color="rgba(255,255,255,0.045)" />
      </Group>
      <Path path={sparks} color={colors.lilac} opacity={0.6} />
      <Rect x={0} y={g.handTop - 60} width={g.width} height={g.height - g.handTop + 60}>
        <LinearGradient
          start={vec(0, g.handTop - 60)}
          end={vec(0, g.height)}
          colors={["rgba(18,8,51,0)", "rgba(18,8,51,0.85)"]}
        />
      </Rect>
      <Group origin={centre} transform={thump}>
        <Circle c={centre} r={g.radius + 34 * g.u} color={colors.glow} opacity={halo}>
          <BlurMask blur={38} style="normal" />
        </Circle>
        <Circle cx={g.cx} cy={g.cy + 12 * g.u} r={g.radius + 11 * g.u} color={ink} />
        <Circle c={centre} r={g.radius + 11 * g.u} color={ink} />
        <Group clip={floor}>
          <Circle c={centre} r={g.radius}>
            <RadialGradient
              c={vec(g.cx, g.cy + g.radius * 0.15)}
              r={g.radius * 1.05}
              colors={[colors.floorLight, colors.floor, "#2a137f"]}
              positions={[0, 0.72, 1]}
            />
          </Circle>
          <Circle
            cx={g.cx}
            cy={g.cy - 14 * g.u}
            r={g.radius + 2 * g.u}
            style="stroke"
            strokeWidth={30 * g.u}
            color="rgba(18,8,51,0.42)"
          />
          <Circle
            c={centre}
            r={g.radius - 26 * g.u}
            style="stroke"
            strokeWidth={3}
            color="rgba(255,255,255,0.1)"
          />
        </Group>
        <Group transform={markSpin}>
          <Path path={mark} color="rgba(255,255,255,0.07)" />
        </Group>
        <Group origin={centre} transform={dashSpin}>
          <Circle
            c={centre}
            r={g.radius * 0.7}
            style="stroke"
            strokeWidth={4}
            strokeCap="round"
            color="rgba(255,255,255,0.13)"
          >
            <DashPathEffect intervals={[2, 22]} />
          </Circle>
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
        <Path
          path={timerPath}
          style="stroke"
          strokeWidth={7 * g.u}
          strokeCap="round"
          color="rgba(255,255,255,0.9)"
          start={0}
          end={fx.timer}
        />
      </Group>
      {g.seats.map((_, seat) => (
        <Win key={seat} g={g} color={tints[seat]} progress={fx.win[seat]} clock={clock} />
      ))}
      {g.seats.map((spot, seat) => (
        <Sun
          key={seat}
          spot={spot}
          u={g.u}
          color={tints[seat]}
          turn={fx.turn[seat]}
          clock={clock}
        />
      ))}
      {g.seats.map((_, seat) => (
        <Trail key={seat} slot={fx.trail[seat]} color={tints[seat]} width={g.trickW * 0.42} />
      ))}
      {g.seats.map((_, seat) => (
        <Burst key={seat} slot={fx.burst[seat]} color={tints[seat]} u={g.u} />
      ))}
    </Canvas>
  );
}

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

export function Sparks({ fx }: { fx: Fx }) {
  return (
    <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
      {fx.shards.map((slot, index) => (
        <Shards key={index} slot={slot} />
      ))}
    </Canvas>
  );
}
