import { Skia, type SkFont } from "@shopify/react-native-skia";

const NOISE = `
float hash(float2 p) {
  p = fract(p * float2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float vnoise(float2 p) {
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
    s += a * vnoise(p);
    p = p * 2.03 + 17.7;
    a *= 0.5;
  }
  return s;
}
`;

export const paperShader = Skia.RuntimeEffect.Make(`
uniform float2 size;
uniform float fold;
${NOISE}
half4 main(float2 xy) {
  float2 uv = xy / size;
  float3 col = float3(0.925, 0.868, 0.735);
  col *= 0.90 + 0.20 * fbm(xy * 0.011);
  float warm = fbm(xy * 0.0045 + 31.0);
  col = mix(col, float3(0.84, 0.72, 0.50), smoothstep(0.45, 0.85, warm) * 0.42);
  float fib = 0.0;
  for (int i = 0; i < 3; i++) {
    float a = 0.5 + float(i) * 1.13;
    float2 d = float2(cos(a), sin(a));
    float2 q = float2(dot(xy, d), dot(xy, float2(-d.y, d.x)));
    fib += vnoise(float2(q.x * 0.045, q.y * 1.9) + float(i) * 40.0);
  }
  col *= 0.93 + 0.14 * fib / 3.0;
  float2 h = float2(xy.x * 0.035 + xy.y * 0.021, xy.y * 2.4 - xy.x * 1.3);
  float hair = smoothstep(0.83, 0.9, vnoise(h)) * smoothstep(0.5, 0.7, vnoise(xy * 0.02 + 9.0));
  col *= 1.0 - 0.16 * hair;
  float2 h2 = float2(xy.y * 0.03 - xy.x * 0.017, xy.x * 2.2 + xy.y * 1.1);
  float pale = smoothstep(0.84, 0.9, vnoise(h2 + 70.0));
  col += 0.045 * pale;
  col *= 0.97 + 0.06 * hash(floor(xy * 3.0));
  float fox = smoothstep(0.64, 0.75, fbm(xy * 0.035 + 7.0)) * smoothstep(0.42, 0.62, fbm(xy * 0.007 + 3.0));
  col = mix(col, float3(0.60, 0.40, 0.20), fox * 0.34);
  float speck = smoothstep(0.93, 0.97, vnoise(xy * 0.5 + 13.0)) * smoothstep(0.6, 0.8, vnoise(xy * 0.03));
  col = mix(col, float3(0.45, 0.30, 0.16), speck * 0.5);
  col *= 1.07 - 0.17 * (uv.x * 0.35 + uv.y * 0.65);
  float2 e = min(xy, size - xy);
  float edge = min(e.x, e.y) + 34.0 * (fbm(xy * 0.018) - 0.5);
  col = mix(col * float3(0.70, 0.58, 0.42), col, smoothstep(-6.0, 78.0, edge));
  float dy = xy.y - fold - 2.0 * sin(xy.x * 0.02);
  col *= 1.0 - 0.15 * exp(-abs(dy) * 1.5);
  col *= 1.0 + 0.07 * exp(-abs(dy + 2.2) * 0.8);
  col *= 1.0 - 0.09 * step(0.0, dy) * exp(-dy * 0.028);
  col *= 1.0 - 0.035 * step(0.0, dy);
  return half4(col, 1.0);
}`)!;

export const wearShader = Skia.RuntimeEffect.Make(`
uniform float strength;
${NOISE}
half4 main(float2 xy) {
  float a = 1.0 - strength * (0.55 * fbm(xy * 0.9) + 0.9 * smoothstep(0.62, 0.8, vnoise(xy * 1.6 + 5.0)) * vnoise(xy * 0.11));
  a = clamp(a, 0.0, 1.0);
  return half4(a);
}`)!;

const f = (n: number) => n.toFixed(2);
const rad = (deg: number) => (deg * Math.PI) / 180;
export const path = (d: string) => Skia.Path.MakeFromSVGString(d)!;
export const polar = (cx: number, cy: number, r: number, deg: number) => ({
  x: cx + r * Math.cos(rad(deg)),
  y: cy + r * Math.sin(rad(deg)),
});
export const circle = (x: number, y: number, r: number) =>
  `M${f(x - r)} ${f(y)}A${f(r)} ${f(r)} 0 1 1 ${f(x + r)} ${f(y)}A${f(r)} ${f(r)} 0 1 1 ${f(x - r)} ${f(y)}Z`;
const line = (x1: number, y1: number, x2: number, y2: number) =>
  `M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}`;

export function seeded(seed: number) {
  let state = (seed * 2654435761) >>> 0 || 1;
  return () => {
    state ^= state << 13;
    state >>>= 0;
    state ^= state >> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 4294967296;
  };
}

export function hatch(x: number, y: number, w: number, h: number, gap: number, dir = 1) {
  let d = "";
  for (let k = -h; k < w; k += gap)
    d += dir > 0 ? line(x + k, y + h, x + k + h, y) : line(x + k, y, x + k + h, y + h);
  return path(d);
}

export function arch(x: number, y: number, w: number, h: number, inset = 0) {
  const l = x - w / 2 + inset;
  const r = x + w / 2 - inset;
  const b = y + h / 2 - inset;
  const t = y - h / 2 + inset;
  const rr = (r - l) / 2;
  return `M${f(l)} ${f(b)}L${f(l)} ${f(t + rr)}A${f(rr)} ${f(rr)} 0 0 1 ${f(r)} ${f(t + rr)}L${f(r)} ${f(b)}Z`;
}

export function roundel(cx: number, cy: number, R: number) {
  const ring = (r: number) => circle(cx, cy, r);
  let ticks = "";
  let majors = "";
  for (let a = 0; a < 360; a += 3) {
    const major = a % 15 === 0;
    const from = polar(cx, cy, R - 7, a);
    const to = polar(cx, cy, R - (major ? 18 : 12.5), a);
    if (major) majors += line(from.x, from.y, to.x, to.y);
    else ticks += line(from.x, from.y, to.x, to.y);
  }
  const kites = (count: number, start: number, tip: number, base: number, half: number) => {
    let outline = "";
    let shade = "";
    for (let i = 0; i < count; i++) {
      const a = start + (i * 360) / count;
      const t = polar(cx, cy, tip, a);
      const p = polar(cx, cy, base, a - half);
      const q = polar(cx, cy, base, a + half);
      outline += `M${f(cx)} ${f(cy)}L${f(p.x)} ${f(p.y)}L${f(t.x)} ${f(t.y)}L${f(q.x)} ${f(q.y)}Z${line(cx, cy, t.x, t.y)}`;
      shade += `M${f(cx)} ${f(cy)}L${f(t.x)} ${f(t.y)}L${f(q.x)} ${f(q.y)}Z`;
    }
    return { outline: path(outline), shade: path(shade) };
  };
  const inner = R - 45;
  let beads = "";
  for (let a = 0; a < 360; a += 6) {
    const p = polar(cx, cy, R - 41.2, a + 3);
    beads += circle(p.x, p.y, 0.95);
  }
  let rays = "";
  for (let a = 0; a < 360; a += 2.5) {
    const from = polar(cx, cy, inner * 0.56, a);
    const to = polar(cx, cy, inner * (a % 5 === 0 ? 0.7 : 0.64), a);
    rays += line(from.x, from.y, to.x, to.y);
  }
  return {
    bold: path(ring(R) + ring(R - 22)),
    medium: path(ring(R - 37.5)),
    fine: path(ring(R - 4.5) + ring(R - 19.5) + ring(inner) + ring(inner * 0.56)),
    ticks: path(ticks),
    majors: path(majors),
    beads: path(beads),
    rays: path(rays),
    disc: path(ring(R)),
    lip: path(ring(R + 1)),
    cast: path(circle(cx + 4.5, cy + 6, R + 2.5)),
    field: path(ring(inner)),
    hatch: hatch(cx - R - 12, cy - R - 12, 2 * R + 24, 2 * R + 24, 2.1),
    dense: hatch(cx - R, cy - R, 2 * R, 2 * R, 1.55, -1),
    cardinal: kites(4, -90, inner - 3, 24, 45),
    ordinal: kites(4, -45, inner * 0.74, 21, 45),
    minor: kites(8, -67.5, inner * 0.5, 19, 22.5),
    text: path(
      `M${f(cx)} ${f(cy - R + 33.5)}A${f(R - 33.5)} ${f(R - 33.5)} 0 1 1 ${f(cx - 0.01)} ${f(cy - R + 33.5)}`,
    ),
    textRadius: R - 33.5,
  };
}

export function blob(x: number, y: number, r: number, seed: number, wobble = 0.1, points = 13) {
  const random = seeded(seed);
  const at = Array.from({ length: points }, (_, i) =>
    polar(x, y, r * (1 - wobble / 2 + wobble * random()), (i * 360) / points + random() * 9),
  );
  const mid = (a: { x: number; y: number }, b: { x: number; y: number }) => ({
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
  });
  const start = mid(at[points - 1], at[0]);
  let d = `M${f(start.x)} ${f(start.y)}`;
  for (let i = 0; i < points; i++) {
    const next = mid(at[i], at[(i + 1) % points]);
    d += `Q${f(at[i].x)} ${f(at[i].y)} ${f(next.x)} ${f(next.y)}`;
  }
  return `${d}Z`;
}

export function crack(x: number, y: number, r: number, seed: number) {
  const random = seeded(seed + 77);
  const steps = 6;
  const points = Array.from({ length: steps + 1 }, (_, i) => ({
    x: x + (random() - 0.5) * r * 0.5 + (i - steps / 2) * r * 0.06,
    y: y - r * 1.25 + (i * r * 2.5) / steps,
  }));
  const run = points.map((p) => `L${f(p.x)} ${f(p.y)}`).join("");
  return {
    line: `M${run.slice(1)}`,
    left: `M${f(x - r * 1.6)} ${f(y - r * 1.6)}${run}L${f(x - r * 1.6)} ${f(y + r * 1.6)}Z`,
    right: `M${f(x + r * 1.6)} ${f(y - r * 1.6)}${run}L${f(x + r * 1.6)} ${f(y + r * 1.6)}Z`,
  };
}

export function star(x: number, y: number, r: number, points = 4, pinch = 0.36) {
  let d = "";
  for (let i = 0; i < points * 2; i++) {
    const p = polar(x, y, i % 2 ? r * pinch : r, -90 + (i * 180) / points);
    d += `${i ? "L" : "M"}${f(p.x)} ${f(p.y)}`;
  }
  return `${d}Z`;
}

export function splatter(x: number, y: number, r: number, seed: number, count = 11) {
  const random = seeded(seed + 5);
  return Array.from({ length: count }, () => {
    const p = polar(x, y, r * (0.72 + random() * 0.75), random() * 360);
    return { x: p.x, y: p.y, r: 0.5 + random() * random() * r * 0.11 };
  });
}

export function tallyStroke(x: number, y: number, size: number, index: number, seed: number) {
  const random = seeded(seed * 13 + index + 1);
  const gap = size * 0.34;
  const group = Math.floor(index / 5);
  const left = x + group * gap * 5.4;
  if (index % 5 === 4)
    return `M${f(left - gap * 0.7)} ${f(y + size * 0.26)}Q${f(left + gap * 1.5)} ${f(y - size * 0.02 + random() * 3)} ${f(left + gap * 3.8)} ${f(y - size * 0.3)}`;
  const at = left + (index % 5) * gap;
  const lean = (random() - 0.5) * size * 0.14;
  return `M${f(at + lean)} ${f(y - size / 2)}Q${f(at + (random() - 0.5) * 3)} ${f(y)} ${f(at - lean)} ${f(y + size / 2)}`;
}

export function loop(x: number, y: number, rx: number, ry: number, seed: number) {
  const random = seeded(seed + 3);
  const turns = 1.18;
  const steps = 26;
  const start = -200 + random() * 20;
  const points = Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const a = start + t * turns * 360;
    const grow = 1 + 0.07 * t + 0.03 * Math.sin(t * 9 + seed);
    return {
      x: x + Math.cos(rad(a)) * rx * grow,
      y: y + Math.sin(rad(a)) * ry * grow,
    };
  });
  let d = `M${f(points[0].x)} ${f(points[0].y)}`;
  for (let i = 1; i < steps; i++) {
    const mx = (points[i].x + points[i + 1].x) / 2;
    const my = (points[i].y + points[i + 1].y) / 2;
    d += `Q${f(points[i].x)} ${f(points[i].y)} ${f(mx)} ${f(my)}`;
  }
  const last = points[steps];
  return `${d}Q${f(last.x + rx * 0.3)} ${f(last.y - ry * 0.1)} ${f(last.x + rx * 0.62)} ${f(last.y - ry * 0.34)}`;
}

export function laurel(x: number, y: number, r: number) {
  let d = "";
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const a = 90 + side * (18 + i * 17);
      const p = polar(x, y, r, a);
      const tip = polar(x, y, r + r * 0.2, a + side * 13);
      const out = polar(x, y, r + r * 0.19, a + side * 2);
      const back = polar(x, y, r - r * 0.02, a + side * 11);
      d += `M${f(p.x)} ${f(p.y)}Q${f(out.x)} ${f(out.y)} ${f(tip.x)} ${f(tip.y)}Q${f(back.x)} ${f(back.y)} ${f(p.x)} ${f(p.y)}Z`;
      const inTip = polar(x, y, r - r * 0.2, a + side * 13);
      const inOut = polar(x, y, r - r * 0.19, a + side * 2);
      d += `M${f(p.x)} ${f(p.y)}Q${f(inOut.x)} ${f(inOut.y)} ${f(inTip.x)} ${f(inTip.y)}Q${f(back.x)} ${f(back.y)} ${f(p.x)} ${f(p.y)}Z`;
    }
  }
  const from = polar(x, y, r, 90 - 170);
  const to = polar(x, y, r, 90 + 170);
  const stem = `M${f(from.x)} ${f(from.y)}A${f(r)} ${f(r)} 0 1 1 ${f(to.x)} ${f(to.y)}`;
  return { leaves: path(d), stem: path(stem) };
}

export function centred(font: SkFont, text: string, x: number, y: number) {
  const box = font.measureText(text);
  return { x: x - box.x - box.width / 2, y: y - box.y - box.height / 2 };
}
