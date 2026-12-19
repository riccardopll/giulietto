import {
  BlurMask,
  Circle,
  ColorMatrix,
  drawAsImage,
  Group,
  Image,
  ImageFormat,
  LinearGradient,
  Oval,
  Path,
  RadialGradient,
  RoundedRect,
  Skia,
  useImage,
  vec,
  type SkImage,
  type SkPath,
} from "@shopify/react-native-skia";
import { useEffect, useState, type ReactElement } from "react";
import { PixelRatio } from "react-native";
import { avatars, type AvatarId } from "../../../src/shared/avatars";
import { colors } from "../theme";

export type Sprite = { uri: string; width: number; height: number };
export type Sprites = Awaited<ReturnType<typeof build>>;

const GOLD = [colors.goldLit, colors.gold, colors.goldDeep, colors.gold, colors.goldShade];

async function render(element: ReactElement, width: number, height: number): Promise<Sprite> {
  const density = Math.min(3, PixelRatio.get());
  const image = await drawAsImage(<Group transform={[{ scale: density }]}>{element}</Group>, {
    width: Math.ceil(width * density),
    height: Math.ceil(height * density),
  });
  return {
    uri: `data:image/png;base64,${image!.encodeToBase64(ImageFormat.PNG, 100)}`,
    width,
    height,
  };
}

function petals(cx: number, cy: number, size: number, count: number, turn = 0, squash = 1) {
  const path = Skia.PathBuilder.Make();
  for (let index = 0; index < count; index++) {
    const angle = ((index + turn) / count) * Math.PI * 2;
    const at = (a: number, r: number) =>
      [cx + Math.cos(a) * r, cy + Math.sin(a) * r * squash] as const;
    const tip = at(angle, size);
    const left = at(angle - 0.42, size * 0.66);
    const right = at(angle + 0.42, size * 0.66);
    path.moveTo(cx, cy);
    path.quadTo(left[0], left[1], tip[0], tip[1]);
    path.quadTo(right[0], right[1], cx, cy);
  }
  return path.build();
}

function plate(x: number, y: number, w: number, h: number, notch: number) {
  const path = Skia.PathBuilder.Make();
  path.moveTo(x + notch, y);
  path.lineTo(x + w - notch, y);
  path.quadTo(x + w - notch, y + notch, x + w, y + notch);
  path.lineTo(x + w, y + h - notch);
  path.quadTo(x + w - notch, y + h - notch, x + w - notch, y + h);
  path.lineTo(x + notch, y + h);
  path.quadTo(x + notch, y + h - notch, x, y + h - notch);
  path.lineTo(x, y + notch);
  path.quadTo(x + notch, y + notch, x + notch, y);
  path.close();
  return path.build();
}

function arrow(cx: number, cy: number, size: number, up: boolean) {
  const s = up ? -1 : 1;
  const path = Skia.PathBuilder.Make();
  path.moveTo(cx, cy + s * size);
  path.lineTo(cx - size * 0.92, cy + s * size * 0.02);
  path.lineTo(cx - size * 0.36, cy + s * size * 0.02);
  path.lineTo(cx - size * 0.36, cy - s * size * 0.9);
  path.lineTo(cx + size * 0.36, cy - s * size * 0.9);
  path.lineTo(cx + size * 0.36, cy + s * size * 0.02);
  path.lineTo(cx + size * 0.92, cy + s * size * 0.02);
  path.close();
  return path.build();
}

function cardBack(w: number, h: number) {
  const inset = w * 0.06;
  const panel = { x: inset, y: inset, width: w - inset * 2, height: h - inset * 2 };
  const lattice = Skia.PathBuilder.Make();
  const step = w * 0.118;
  for (let offset = -h; offset < w + h; offset += step) {
    lattice.moveTo(offset, 0);
    lattice.lineTo(offset + h * 0.58, h);
    lattice.moveTo(offset, 0);
    lattice.lineTo(offset - h * 0.58, h);
  }
  const clip = Skia.RRectXY(Skia.XYWHRect(panel.x, panel.y, panel.width, panel.height), 5, 5);
  const cx = w / 2;
  const cy = h / 2;
  return (
    <Group>
      <RoundedRect x={0} y={0} width={w} height={h} r={w * 0.075} color={colors.ivory} />
      <Group clip={clip}>
        <RoundedRect {...panel} r={5}>
          <LinearGradient
            start={vec(0, 0)}
            end={vec(w, h)}
            colors={["#a31a2c", "#6f0d1c", "#8a1424"]}
          />
        </RoundedRect>
        <Path path={lattice.build()} style="stroke" strokeWidth={1} color="rgba(240,196,104,0.5)" />
        <RoundedRect {...panel} r={5}>
          <RadialGradient
            c={vec(cx, cy)}
            r={h * 0.6}
            colors={["rgba(30,2,8,0)", "rgba(30,2,8,0)", "rgba(30,2,8,0.5)"]}
            positions={[0, 0.55, 1]}
          />
        </RoundedRect>
      </Group>
      <RoundedRect {...panel} r={5} style="stroke" strokeWidth={2} color={colors.gold} />
      <RoundedRect
        x={panel.x + 4}
        y={panel.y + 4}
        width={panel.width - 8}
        height={panel.height - 8}
        r={3}
        style="stroke"
        strokeWidth={0.8}
        color="rgba(251,230,162,0.8)"
      />
      <Oval x={cx - w * 0.25} y={cy - w * 0.32} width={w * 0.5} height={w * 0.64}>
        <LinearGradient
          start={vec(cx - w * 0.25, cy - w * 0.3)}
          end={vec(cx + w * 0.25, cy + w * 0.3)}
          colors={GOLD}
        />
      </Oval>
      <Oval
        x={cx - w * 0.215}
        y={cy - w * 0.285}
        width={w * 0.43}
        height={w * 0.57}
        color="#4b0914"
      />
      <Path path={petals(cx, cy, w * 0.19, 8, 0, 1.25)} color={colors.gold} />
      <Path path={petals(cx, cy, w * 0.11, 8, 0.5, 1.25)} color="#7c0f20" />
      <Circle cx={cx} cy={cy} r={w * 0.03} color={colors.goldLit} />
    </Group>
  );
}

function softRect(w: number, h: number, pad: number, r: number, blur: number, color: string) {
  return (
    <RoundedRect x={pad} y={pad} width={w} height={h} r={r} color={color}>
      <BlurMask blur={blur} style="normal" />
    </RoundedRect>
  );
}

function sheen(w: number, h: number) {
  return (
    <RoundedRect x={0} y={0} width={w} height={h} r={w * 0.075}>
      <LinearGradient
        start={vec(0, 0)}
        end={vec(w, h * 0.8)}
        colors={[
          "rgba(255,255,255,0.3)",
          "rgba(255,255,255,0)",
          "rgba(255,244,214,0.16)",
          "rgba(255,255,255,0)",
          "rgba(40,10,0,0.14)",
        ]}
        positions={[0, 0.3, 0.48, 0.62, 1]}
      />
    </RoundedRect>
  );
}

const PORTRAIT_PAD = 16;

function portrait(image: SkImage, w: number, h: number, out: boolean) {
  const pad = PORTRAIT_PAD;
  const cx = pad + w / 2;
  const cy = pad + h / 2;
  const ring = w * 0.1;
  const inner = { x: pad + ring, y: pad + ring, width: w - ring * 2, height: h - ring * 2 };
  const beads = Array.from({ length: 40 }, (_, index) => {
    const angle = (index / 40) * Math.PI * 2;
    return {
      x: cx + Math.cos(angle) * (w / 2 - ring * 0.5),
      y: cy + Math.sin(angle) * (h / 2 - ring * 0.5),
    };
  });
  const scroll = (side: number, y: number) => {
    const path = Skia.PathBuilder.Make();
    path.moveTo(cx + side * w * 0.06, y);
    path.cubicTo(
      cx + side * w * 0.2,
      y - 9,
      cx + side * w * 0.36,
      y - 3,
      cx + side * w * 0.3,
      y + 6,
    );
    path.cubicTo(
      cx + side * w * 0.26,
      y + 10,
      cx + side * w * 0.2,
      y + 7,
      cx + side * w * 0.23,
      y + 3,
    );
    return path.build();
  };
  return (
    <Group>
      <Oval x={pad - 2} y={pad + 5} width={w + 4} height={h + 4} color="rgba(0,0,0,0.75)">
        <BlurMask blur={9} style="normal" />
      </Oval>
      <Oval x={pad} y={pad} width={w} height={h}>
        <LinearGradient start={vec(pad, pad)} end={vec(pad + w, pad + h)} colors={GOLD} />
      </Oval>
      <Oval
        x={pad + 1.2}
        y={pad + 1.2}
        width={w - 2.4}
        height={h - 2.4}
        style="stroke"
        strokeWidth={1.4}
        color="rgba(255,250,220,0.75)"
      />
      {beads.map((bead, index) => (
        <Group key={index}>
          <Circle cx={bead.x} cy={bead.y + 0.6} r={2.3} color="rgba(74,44,12,0.8)" />
          <Circle cx={bead.x} cy={bead.y} r={2} color={colors.gold} />
          <Circle cx={bead.x - 0.6} cy={bead.y - 0.6} r={0.8} color="#fff6d0" />
        </Group>
      ))}
      <Oval
        x={inner.x - 2}
        y={inner.y - 2}
        width={inner.width + 4}
        height={inner.height + 4}
        style="stroke"
        strokeWidth={2.4}
        color={colors.goldShade}
      />
      <Group clip={Skia.Path.Oval(Skia.XYWHRect(inner.x, inner.y, inner.width, inner.height))}>
        <Image
          image={image}
          x={cx - inner.height * 0.52}
          y={inner.y - inner.height * 0.02}
          width={inner.height * 1.04}
          height={inner.height * 1.04}
          fit="cover"
        >
          {out && (
            <ColorMatrix
              matrix={[
                0.25, 0.5, 0.1, 0, 0, 0.25, 0.5, 0.1, 0, 0, 0.25, 0.5, 0.1, 0, 0, 0, 0, 0, 1, 0,
              ]}
            />
          )}
        </Image>
        <Oval {...inner}>
          <RadialGradient
            c={vec(cx, inner.y + inner.height * 0.3)}
            r={inner.height * 0.75}
            colors={
              out
                ? ["rgba(10,4,8,0.28)", "rgba(10,4,8,0.5)", "rgba(10,4,8,0.82)"]
                : ["rgba(255,214,150,0.12)", "rgba(40,6,10,0.04)", "rgba(30,4,8,0.6)"]
            }
            positions={[0, 0.55, 1]}
          />
        </Oval>
        <Oval {...inner} style="stroke" strokeWidth={9} color="rgba(10,2,4,0.6)">
          <BlurMask blur={5} style="normal" />
        </Oval>
      </Group>
      <Path path={petals(cx, pad + 1, 11, 7, 0.25, 0.9)} color={colors.goldDeep} />
      <Path path={petals(cx, pad, 10, 7, 0.25, 0.9)}>
        <LinearGradient start={vec(cx - 10, pad - 10)} end={vec(cx + 10, pad + 10)} colors={GOLD} />
      </Path>
      <Circle cx={cx} cy={pad} r={3} color={colors.goldLit} />
      {[-1, 1].map((side) => (
        <Group key={side}>
          <Path
            path={scroll(side, pad + 1)}
            style="stroke"
            strokeWidth={3.4}
            strokeCap="round"
            color={colors.goldDeep}
          />
          <Path
            path={scroll(side, pad)}
            style="stroke"
            strokeWidth={2.2}
            strokeCap="round"
            color={colors.goldLit}
          />
        </Group>
      ))}
      {out && <Oval x={pad} y={pad - 12} width={w} height={h + 14} color="rgba(7,3,10,0.4)" />}
    </Group>
  );
}

function rose(size: number, fresh: boolean) {
  const c = size / 2;
  const r = size * 0.42;
  const tones = fresh
    ? {
        deep: "#7d0a1e",
        mid: "#c20f2c",
        lit: "#ee3550",
        edge: "rgba(60,0,12,0.55)",
        leaf: ["#3d8a48", "#1d4a26"],
      }
    : {
        deep: "#2a1410",
        mid: "#4a2218",
        lit: "#5d3122",
        edge: "rgba(10,4,2,0.6)",
        leaf: ["#4d4a26", "#2a2814"],
      };
  const leaf = (angle: number) => {
    const path = Skia.PathBuilder.Make();
    const tip = [c + Math.cos(angle) * r * 1.2, c + Math.sin(angle) * r * 1.2];
    const a = [c + Math.cos(angle - 0.5) * r * 0.8, c + Math.sin(angle - 0.5) * r * 0.8];
    const b = [c + Math.cos(angle + 0.5) * r * 0.8, c + Math.sin(angle + 0.5) * r * 0.8];
    path.moveTo(c, c);
    path.quadTo(a[0], a[1], tip[0], tip[1]);
    path.quadTo(b[0], b[1], c, c);
    return path.build();
  };
  const ring = (count: number, distance: number, radius: number, turn: number, color: string) =>
    Array.from({ length: count }, (_, index) => {
      const angle = ((index + turn) / count) * Math.PI * 2;
      const x = c + Math.cos(angle) * distance;
      const y = c + Math.sin(angle) * distance;
      return (
        <Group key={`${distance}:${index}`}>
          <Circle cx={x} cy={y} r={radius} color={color} />
          <Circle cx={x} cy={y} r={radius} style="stroke" strokeWidth={0.7} color={tones.edge} />
        </Group>
      );
    });
  const swirl = Skia.PathBuilder.Make();
  swirl.moveTo(c + r * 0.22, c);
  swirl.cubicTo(c + r * 0.2, c - r * 0.3, c - r * 0.3, c - r * 0.22, c - r * 0.2, c + r * 0.08);
  swirl.cubicTo(c - r * 0.12, c + r * 0.26, c + r * 0.1, c + r * 0.18, c + r * 0.06, c);
  return (
    <Group>
      <Circle cx={c} cy={c + 1.5} r={r * 0.95} color="rgba(0,0,0,0.6)">
        <BlurMask blur={2.5} style="normal" />
      </Circle>
      {[2.5, 0.65, 4.4].map((angle) => (
        <Path key={angle} path={leaf(angle)}>
          <LinearGradient start={vec(0, 0)} end={vec(size, size)} colors={tones.leaf} />
        </Path>
      ))}
      {ring(5, r * 0.52, r * 0.52, 0.1, tones.deep)}
      {ring(4, r * 0.3, r * 0.44, 0.6, tones.mid)}
      <Circle cx={c} cy={c} r={r * 0.36} color={tones.lit} />
      <Path
        path={swirl.build()}
        style="stroke"
        strokeWidth={1}
        strokeCap="round"
        color={tones.deep}
      />
      {fresh && (
        <Circle cx={c - r * 0.3} cy={c - r * 0.36} r={r * 0.5}>
          <RadialGradient
            c={vec(c - r * 0.3, c - r * 0.36)}
            r={r * 0.5}
            colors={["rgba(255,200,200,0.5)", "rgba(255,200,200,0)"]}
          />
        </Circle>
      )}
    </Group>
  );
}

function petal(w: number, h: number) {
  const path = Skia.PathBuilder.Make();
  path.moveTo(w / 2, 0.5);
  path.cubicTo(w * 1.05, h * 0.25, w * 0.95, h * 0.85, w / 2, h - 0.5);
  path.cubicTo(w * 0.05, h * 0.85, -w * 0.05, h * 0.25, w / 2, 0.5);
  return (
    <Path path={path.build()}>
      <LinearGradient
        start={vec(0, 0)}
        end={vec(w, h)}
        colors={["#f2405a", "#c20f2c", "#7d0a1e"]}
      />
    </Path>
  );
}

function plaque(w: number, h: number, pad: number) {
  const outer = plate(pad, pad, w, h, 7);
  const inner = plate(pad + 4, pad + 4, w - 8, h - 8, 5);
  return (
    <Group>
      <Path path={plate(pad, pad + 3, w, h, 7)} color="rgba(0,0,0,0.7)">
        <BlurMask blur={4} style="normal" />
      </Path>
      <Path path={outer}>
        <LinearGradient start={vec(pad, pad)} end={vec(pad + w, pad + h)} colors={GOLD} />
      </Path>
      <Path path={outer} style="stroke" strokeWidth={1} color="rgba(255,250,220,0.8)" />
      <Path path={inner}>
        <LinearGradient start={vec(0, pad)} end={vec(0, pad + h)} colors={["#5c0d1a", "#2a050c"]} />
      </Path>
      <Path path={inner} style="stroke" strokeWidth={1.2} color="rgba(40,16,4,0.9)" />
      <Path
        path={plate(pad + 6.5, pad + 6.5, w - 13, h - 13, 4)}
        style="stroke"
        strokeWidth={0.7}
        color="rgba(227,180,84,0.55)"
      />
    </Group>
  );
}

function pip(size: number, kind: "off" | "gold" | "red") {
  const c = size / 2;
  const r = size * 0.32;
  return (
    <Group>
      {kind !== "off" && (
        <Circle
          cx={c}
          cy={c}
          r={r * 1.25}
          color={kind === "gold" ? "rgba(255,214,120,0.75)" : "rgba(255,40,60,0.7)"}
        >
          <BlurMask blur={2.4} style="normal" />
        </Circle>
      )}
      <Circle
        cx={c}
        cy={c}
        r={r + 1.2}
        color={kind === "off" ? colors.goldDeep : colors.goldShade}
      />
      <Circle cx={c} cy={c} r={r}>
        <RadialGradient
          c={vec(c - r * 0.35, c - r * 0.4)}
          r={r * 1.5}
          colors={
            kind === "gold"
              ? ["#fffbe0", colors.gold, colors.goldDeep]
              : kind === "red"
                ? ["#ffb0b0", "#e8182f", "#70081a"]
                : ["#3a1016", "#1a0508", "#0c0204"]
          }
        />
      </Circle>
    </Group>
  );
}

function halo(w: number, h: number, pad: number) {
  return (
    <Oval x={pad} y={pad} width={w} height={h} color="rgba(255,214,130,0.95)">
      <BlurMask blur={pad * 0.42} style="normal" />
    </Oval>
  );
}

function shade(w: number, h: number) {
  return (
    <Oval
      x={PORTRAIT_PAD - 1}
      y={PORTRAIT_PAD - 12}
      width={w + 2}
      height={h + 14}
      color="#07030a"
    />
  );
}

const BULB_GAP = 21;

function bulbRing(w: number, h: number, pad: number) {
  const inset = pad + 12;
  const cols = Math.round((w - 24) / BULB_GAP);
  const rows = Math.round((h - 24) / BULB_GAP);
  const points: { x: number; y: number }[] = [];
  for (let index = 0; index < cols; index++)
    points.push({ x: inset + ((w - 24) * index) / cols, y: inset });
  for (let index = 0; index < rows; index++)
    points.push({ x: pad + w - 12, y: inset + ((h - 24) * index) / rows });
  for (let index = 0; index < cols; index++)
    points.push({ x: pad + w - 12 - ((w - 24) * index) / cols, y: pad + h - 12 });
  for (let index = 0; index < rows; index++)
    points.push({ x: inset, y: pad + h - 12 - ((h - 24) * index) / rows });
  return points;
}

function board(w: number, h: number, pad: number) {
  const cx = pad + w / 2;
  return (
    <Group>
      <RoundedRect x={pad - 2} y={pad + 8} width={w + 4} height={h} r={22} color="rgba(0,0,0,0.75)">
        <BlurMask blur={14} style="normal" />
      </RoundedRect>
      <RoundedRect x={pad} y={pad} width={w} height={h} r={20}>
        <LinearGradient start={vec(pad, pad)} end={vec(pad + w, pad + h)} colors={GOLD} />
      </RoundedRect>
      <RoundedRect
        x={pad + 1.5}
        y={pad + 1.5}
        width={w - 3}
        height={h - 3}
        r={19}
        style="stroke"
        strokeWidth={1.6}
        color="rgba(255,250,220,0.8)"
      />
      <RoundedRect x={pad + 4} y={pad + 4} width={w - 8} height={h - 8} r={16}>
        <LinearGradient start={vec(0, pad)} end={vec(0, pad + h)} colors={["#3a0a12", "#19040a"]} />
      </RoundedRect>
      <RoundedRect x={pad + 23} y={pad + 23} width={w - 46} height={h - 46} r={10}>
        <LinearGradient start={vec(0, pad)} end={vec(0, pad + h)} colors={["#6b0f1e", "#3c0811"]} />
      </RoundedRect>
      <RoundedRect
        x={pad + 23}
        y={pad + 23}
        width={w - 46}
        height={h - 46}
        r={10}
        style="stroke"
        strokeWidth={5}
        color="rgba(8,2,4,0.55)"
      >
        <BlurMask blur={4} style="normal" />
      </RoundedRect>
      <RoundedRect
        x={pad + 22}
        y={pad + 22}
        width={w - 44}
        height={h - 44}
        r={11}
        style="stroke"
        strokeWidth={1.2}
        color={colors.goldDeep}
      />
      {bulbRing(w, h, pad).map((point, index) => (
        <Group key={index}>
          <Circle cx={point.x} cy={point.y} r={5.4} color="#120306" />
          <Circle cx={point.x} cy={point.y} r={4} color="#5b3a1a" />
          <Circle cx={point.x - 1} cy={point.y - 1} r={1.4} color="rgba(255,230,180,0.55)" />
        </Group>
      ))}
      <Path path={petals(cx, pad + 1, 15, 7, 0.25, 0.9)} color={colors.goldDeep} />
      <Path path={petals(cx, pad, 14, 7, 0.25, 0.9)}>
        <LinearGradient start={vec(cx - 14, pad - 14)} end={vec(cx + 14, pad + 14)} colors={GOLD} />
      </Path>
      <Circle cx={cx} cy={pad} r={4} color={colors.goldLit} />
    </Group>
  );
}

function bulbs(w: number, h: number, pad: number, phase: number) {
  return (
    <Group>
      {bulbRing(w, h, pad)
        .filter((_, index) => index % 2 === phase)
        .map((point, index) => (
          <Group key={index}>
            <Circle cx={point.x} cy={point.y} r={9} color="rgba(255,190,90,0.7)">
              <BlurMask blur={5} style="normal" />
            </Circle>
            <Circle cx={point.x} cy={point.y} r={4.2}>
              <RadialGradient
                c={vec(point.x, point.y)}
                r={4.2}
                colors={["#ffffff", "#fff0b8", "#ffc45a"]}
              />
            </Circle>
          </Group>
        ))}
    </Group>
  );
}

function tile(w: number, h: number, lit: boolean) {
  return (
    <Group>
      {lit && (
        <RoundedRect x={8} y={8} width={w - 16} height={h - 16} r={14} color="rgba(255,196,96,0.9)">
          <BlurMask blur={7} style="normal" />
        </RoundedRect>
      )}
      <RoundedRect x={8} y={8} width={w - 16} height={h - 16} r={13}>
        {lit ? (
          <RadialGradient
            c={vec(w / 2, h * 0.42)}
            r={h * 0.62}
            colors={["#fff8dc", "#ffd97e", "#e89a2c"]}
          />
        ) : (
          <LinearGradient start={vec(0, 8)} end={vec(0, h - 8)} colors={["#1c050a", "#34090f"]} />
        )}
      </RoundedRect>
      {!lit && (
        <RoundedRect
          x={8}
          y={8}
          width={w - 16}
          height={h - 16}
          r={13}
          style="stroke"
          strokeWidth={4}
          color="rgba(0,0,0,0.6)"
        >
          <BlurMask blur={3} style="inner" />
        </RoundedRect>
      )}
      <RoundedRect
        x={8}
        y={8}
        width={w - 16}
        height={h - 16}
        r={13}
        style="stroke"
        strokeWidth={1.6}
      >
        <LinearGradient
          start={vec(8, 8)}
          end={vec(w - 8, h - 8)}
          colors={
            lit
              ? ["#fffbe6", "#ffd97e", "#b8741c"]
              : [colors.gold, colors.goldDeep, colors.goldShade]
          }
        />
      </RoundedRect>
    </Group>
  );
}

function ribbon(w: number, h: number) {
  return (
    <Group>
      <RoundedRect x={2} y={5} width={w - 4} height={h - 8} r={1} color="rgba(0,0,0,0.7)">
        <BlurMask blur={3} style="normal" />
      </RoundedRect>
      <RoundedRect x={2} y={3} width={w - 4} height={h - 8} r={1}>
        <LinearGradient
          start={vec(0, 3)}
          end={vec(0, h - 5)}
          colors={["#d61f38", "#9a0f22", "#6a0816"]}
        />
      </RoundedRect>
      <RoundedRect x={2} y={4.6} width={w - 4} height={1.3} r={0} color={colors.gold} />
      <RoundedRect x={2} y={h - 8} width={w - 4} height={1.3} r={0} color={colors.gold} />
    </Group>
  );
}

function medal(size: number, up: boolean) {
  const c = size / 2;
  const r = size * 0.4;
  return (
    <Group>
      <Circle cx={c} cy={c + 2} r={r} color="rgba(0,0,0,0.7)">
        <BlurMask blur={size * 0.06} style="normal" />
      </Circle>
      <Circle cx={c} cy={c} r={r}>
        <LinearGradient start={vec(c - r, c - r)} end={vec(c + r, c + r)} colors={GOLD} />
      </Circle>
      <Circle cx={c} cy={c} r={r * 0.84}>
        {up ? (
          <RadialGradient
            c={vec(c, c - r * 0.3)}
            r={r * 1.2}
            colors={["#fff6d0", colors.gold, "#b8741c"]}
          />
        ) : (
          <RadialGradient
            c={vec(c, c - r * 0.3)}
            r={r * 1.2}
            colors={["#7a1222", "#3a0810", "#1c0408"]}
          />
        )}
      </Circle>
      <Circle
        cx={c}
        cy={c}
        r={r * 0.84}
        style="stroke"
        strokeWidth={size * 0.02}
        color="rgba(60,30,6,0.8)"
      />
      <Path path={arrow(c, c, r * 0.5, up)} color={up ? "#5a0c18" : colors.gold} />
    </Group>
  );
}

function button(w: number, h: number, pad: number) {
  const outer = plate(pad, pad, w, h, 11);
  const inner = plate(pad + 5, pad + 5, w - 10, h - 10, 8);
  return (
    <Group>
      <Path path={plate(pad, pad + 5, w, h, 11)} color="rgba(0,0,0,0.8)">
        <BlurMask blur={7} style="normal" />
      </Path>
      <Path path={outer} color="rgba(255,200,96,0.55)">
        <BlurMask blur={9} style="normal" />
      </Path>
      <Path path={outer}>
        <LinearGradient start={vec(pad, pad)} end={vec(pad + w, pad + h)} colors={GOLD} />
      </Path>
      <Path path={outer} style="stroke" strokeWidth={1.2} color="rgba(255,252,230,0.9)" />
      <Path path={inner}>
        <RadialGradient
          c={vec(pad + w / 2, pad + h * 0.3)}
          r={w * 0.6}
          colors={["#fff8dc", "#ffdc86", "#e29a2e"]}
        />
      </Path>
      <Path path={inner} style="stroke" strokeWidth={1.2} color="rgba(120,70,16,0.75)" />
    </Group>
  );
}

function spark(size: number) {
  const c = size / 2;
  const path = Skia.PathBuilder.Make();
  for (let index = 0; index < 8; index++) {
    const angle = (index / 8) * Math.PI * 2;
    const radius = index % 2 ? size * 0.09 : size * 0.46;
    const x = c + Math.cos(angle) * radius;
    const y = c + Math.sin(angle) * radius;
    if (index) path.lineTo(x, y);
    else path.moveTo(x, y);
  }
  path.close();
  return (
    <Group>
      <Circle cx={c} cy={c} r={size * 0.3} color="rgba(255,220,140,0.6)">
        <BlurMask blur={size * 0.14} style="normal" />
      </Circle>
      <Path path={path.build()} color="#fff8dc" />
    </Group>
  );
}

function laurel(w: number, h: number) {
  const leaves: SkPath[] = [];
  for (const side of [-1, 1])
    for (let index = 0; index < 7; index++) {
      const angle = Math.PI / 2 + side * (0.35 + index * 0.33);
      const x = w / 2 + Math.cos(angle) * (w / 2 - 8);
      const y = h / 2 + Math.sin(angle) * (h / 2 - 8);
      const path = Skia.PathBuilder.Make();
      const turn = angle + side * 1.15;
      const tip = [x + Math.cos(turn) * 11, y + Math.sin(turn) * 11];
      const a = [x + Math.cos(turn - 0.7) * 6, y + Math.sin(turn - 0.7) * 6];
      const b = [x + Math.cos(turn + 0.7) * 6, y + Math.sin(turn + 0.7) * 6];
      path.moveTo(x, y);
      path.quadTo(a[0], a[1], tip[0], tip[1]);
      path.quadTo(b[0], b[1], x, y);
      leaves.push(path.build());
    }
  return (
    <Group>
      {leaves.map((path, index) => (
        <Group key={index}>
          <Path path={path} color={colors.goldShade} transform={[{ translateY: 1 }]} />
          <Path path={path}>
            <LinearGradient start={vec(0, 0)} end={vec(w, h)} colors={GOLD} />
          </Path>
        </Group>
      ))}
    </Group>
  );
}

export const SPRITE = {
  shadowPad: 26,
  glowPad: 30,
  portraitPad: PORTRAIT_PAD,
  plaquePad: 8,
  haloPad: 34,
  boardPad: 24,
  plaque: { width: 62, height: 44 },
  pip: 23,
  rose: 30,
  board: [184, 252],
  tile: { width: 96, height: 120 },
  ribbon: { width: 120, height: 22 },
  medal: 96,
  button: { width: 232, height: 62, pad: 16 },
};

async function build(
  images: Record<AvatarId, SkImage>,
  size: { cardW: number; cardH: number; frameW: number; frameH: number; boardW: number },
) {
  const { cardW, cardH, frameW, frameH, boardW } = size;
  const r = cardW * 0.075;
  const faces = async (out: boolean) =>
    Object.fromEntries(
      await Promise.all(
        avatars.map(async (id) => [
          id,
          await render(
            portrait(images[id], frameW, frameH, out),
            frameW + PORTRAIT_PAD * 2,
            frameH + PORTRAIT_PAD * 2,
          ),
        ]),
      ),
    ) as Record<AvatarId, Sprite>;
  const boards = async (h: number) => {
    const pad = SPRITE.boardPad;
    const at = [boardW + pad * 2, h + pad * 2] as const;
    return {
      board: await render(board(boardW, h, pad), ...at),
      bulbs: [
        await render(bulbs(boardW, h, pad, 0), ...at),
        await render(bulbs(boardW, h, pad, 1), ...at),
      ],
    };
  };
  const { shadowPad, glowPad, haloPad, plaquePad } = SPRITE;
  return {
    back: await render(cardBack(cardW, cardH), cardW, cardH),
    sheen: await render(sheen(cardW, cardH), cardW, cardH),
    shadow: await render(
      softRect(cardW, cardH, shadowPad, r, 11, "rgba(0,0,0,0.95)"),
      cardW + shadowPad * 2,
      cardH + shadowPad * 2,
    ),
    contact: await render(
      softRect(cardW, cardH, shadowPad, r, 4, "rgba(0,0,0,0.9)"),
      cardW + shadowPad * 2,
      cardH + shadowPad * 2,
    ),
    glow: await render(
      softRect(cardW, cardH, glowPad, r + 4, 13, "rgba(255,206,110,1)"),
      cardW + glowPad * 2,
      cardH + glowPad * 2,
    ),
    portraits: await faces(false),
    ghosts: await faces(true),
    shade: await render(
      shade(frameW, frameH),
      frameW + PORTRAIT_PAD * 2,
      frameH + PORTRAIT_PAD * 2,
    ),
    halo: await render(halo(frameW, frameH, haloPad), frameW + haloPad * 2, frameH + haloPad * 2),
    rose: await render(rose(SPRITE.rose, true), SPRITE.rose, SPRITE.rose),
    wilt: await render(rose(SPRITE.rose, false), SPRITE.rose, SPRITE.rose),
    petal: await render(petal(10, 13), 10, 13),
    plaque: await render(
      plaque(SPRITE.plaque.width, SPRITE.plaque.height, plaquePad),
      SPRITE.plaque.width + plaquePad * 2,
      SPRITE.plaque.height + plaquePad * 2,
    ),
    pipOff: await render(pip(SPRITE.pip, "off"), SPRITE.pip, SPRITE.pip),
    pipGold: await render(pip(SPRITE.pip, "gold"), SPRITE.pip, SPRITE.pip),
    pipRed: await render(pip(SPRITE.pip, "red"), SPRITE.pip, SPRITE.pip),
    boards: [await boards(SPRITE.board[0]), await boards(SPRITE.board[1])],
    tile: await render(
      tile(SPRITE.tile.width, SPRITE.tile.height, false),
      SPRITE.tile.width,
      SPRITE.tile.height,
    ),
    tileLit: await render(
      tile(SPRITE.tile.width, SPRITE.tile.height, true),
      SPRITE.tile.width,
      SPRITE.tile.height,
    ),
    ribbon: await render(
      ribbon(SPRITE.ribbon.width, SPRITE.ribbon.height),
      SPRITE.ribbon.width,
      SPRITE.ribbon.height,
    ),
    high: await render(medal(SPRITE.medal, true), SPRITE.medal, SPRITE.medal),
    low: await render(medal(SPRITE.medal, false), SPRITE.medal, SPRITE.medal),
    button: await render(
      button(SPRITE.button.width, SPRITE.button.height, SPRITE.button.pad),
      SPRITE.button.width + SPRITE.button.pad * 2,
      SPRITE.button.height + SPRITE.button.pad * 2,
    ),
    spark: await render(spark(24), 24, 24),
    laurel: await render(laurel(96, 78), 96, 78),
  };
}

export function useSprites(size: Parameters<typeof build>[1]) {
  const kingCups = useImage(require("../../../public/avatars/king-cups.webp"));
  const queenCoins = useImage(require("../../../public/avatars/queen-coins.webp"));
  const kingClubs = useImage(require("../../../public/avatars/king-clubs.webp"));
  const queenCups = useImage(require("../../../public/avatars/queen-cups.webp"));
  const knightSwords = useImage(require("../../../public/avatars/knight-swords.webp"));
  const [sprites, setSprites] = useState<Sprites | null>(null);
  const { cardW, cardH, frameW, frameH, boardW } = size;

  useEffect(() => {
    if (!kingCups || !queenCoins || !kingClubs || !queenCups || !knightSwords) return;
    let live = true;
    build(
      {
        "king-cups": kingCups,
        "queen-coins": queenCoins,
        "king-clubs": kingClubs,
        "queen-cups": queenCups,
        "knight-swords": knightSwords,
      },
      { cardW, cardH, frameW, frameH, boardW },
    ).then((built) => {
      if (live) setSprites(built);
    });
    return () => {
      live = false;
    };
  }, [
    kingCups,
    queenCoins,
    kingClubs,
    queenCups,
    knightSwords,
    cardW,
    cardH,
    frameW,
    frameH,
    boardW,
  ]);

  return sprites;
}
