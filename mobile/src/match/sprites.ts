import {
  BlurStyle,
  ClipOp,
  PaintStyle,
  Skia,
  StrokeCap,
  StrokeJoin,
  TileMode,
  vec,
  type SkCanvas,
  type SkPaint,
  type SkTypeface,
} from "@shopify/react-native-skia";

const DENSITY = 3;

export type Sprite = { uri: string; width: number; height: number };
export type Sprites = ReturnType<typeof makeSprites>;

function sprite(width: number, height: number, draw: (canvas: SkCanvas) => void): Sprite {
  const surface = Skia.Surface.Make(Math.ceil(width * DENSITY), Math.ceil(height * DENSITY))!;
  const canvas = surface.getCanvas();
  canvas.scale(DENSITY, DENSITY);
  draw(canvas);
  surface.flush();
  const uri = `data:image/png;base64,${surface.makeImageSnapshot().encodeToBase64()}`;
  return { uri, width, height };
}

function random(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function fill(color: string, alpha = 1) {
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setColor(Skia.Color(color));
  paint.setAlphaf(alpha);
  return paint;
}

function stroke(color: string, width: number, alpha = 1) {
  const paint = fill(color, alpha);
  paint.setStyle(PaintStyle.Stroke);
  paint.setStrokeWidth(width);
  paint.setStrokeCap(StrokeCap.Round);
  paint.setStrokeJoin(StrokeJoin.Round);
  return paint;
}

function blurred(paint: SkPaint, sigma: number) {
  paint.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, sigma, true));
  return paint;
}

function tones(list: string[]) {
  return list.map((color) => Skia.Color(color));
}

function radial(x: number, y: number, radius: number, list: string[], stops: number[] | null) {
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setShader(
    Skia.Shader.MakeRadialGradient(vec(x, y), radius, tones(list), stops, TileMode.Clamp),
  );
  return paint;
}

function linear(x0: number, y0: number, x1: number, y1: number, list: string[]) {
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setShader(
    Skia.Shader.MakeLinearGradient(vec(x0, y0), vec(x1, y1), tones(list), null, TileMode.Clamp),
  );
  return paint;
}

function sweep(x: number, y: number, list: string[]) {
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setShader(Skia.Shader.MakeSweepGradient(x, y, tones(list), null, TileMode.Clamp));
  return paint;
}

function path(svg: string) {
  return Skia.Path.MakeFromSVGString(svg)!;
}

function circlePath(x: number, y: number, radius: number) {
  return Skia.PathBuilder.Make().addCircle(x, y, radius).build();
}

function rrect(x: number, y: number, width: number, height: number, radius: number) {
  return Skia.RRectXY(Skia.XYWHRect(x, y, width, height), radius, radius);
}

function arc(x: number, y: number, radius: number, start: number, extent: number) {
  return Skia.PathBuilder.Make()
    .addArc(Skia.XYWHRect(x - radius, y - radius, radius * 2, radius * 2), start, extent)
    .build();
}

function centred(
  canvas: SkCanvas,
  text: string,
  typeface: SkTypeface,
  size: number,
  x: number,
  y: number,
  paints: [SkPaint, number, number][],
) {
  const font = Skia.Font(typeface, size);
  const bounds = font.measureText(text);
  const left = x - bounds.x - bounds.width / 2;
  const top = y - bounds.y - bounds.height / 2;
  for (const [paint, dx, dy] of paints) canvas.drawText(text, left + dx, top + dy, paint, font);
}

function cardBack() {
  const [w, h] = [100, 160];
  return sprite(w, h, (canvas) => {
    canvas.drawRect(Skia.XYWHRect(0, 0, w, h), fill("#efe2c2"));
    const panel = rrect(6, 6, w - 12, h - 12, 5);
    canvas.drawRRect(panel, linear(0, 0, w, h, ["#8a1f2e", "#5c111d", "#42090f"]));
    canvas.save();
    canvas.clipRRect(panel, ClipOp.Intersect, true);
    const lattice = stroke("#d9b45e", 0.9, 0.5);
    for (let offset = -h; offset < w + h; offset += 13) {
      canvas.drawLine(offset, 0, offset + h, h, lattice);
      canvas.drawLine(offset, h, offset + h, 0, lattice);
    }
    const stud = fill("#f1d58a", 0.85);
    for (let row = 0; row * 6.5 < h; row++)
      for (let column = 0; column * 13 < w + 13; column++)
        canvas.drawCircle(column * 13 + (row % 2 ? 6.5 : 0) + 2, row * 6.5 + 2, 1.15, stud);
    canvas.drawRRect(panel, radial(w / 2, h / 2, h * 0.62, ["#00000000", "#00000066"], [0.55, 1]));
    canvas.restore();
    canvas.drawRRect(rrect(9.5, 9.5, w - 19, h - 19, 3.5), stroke("#e3c06a", 1.3, 0.9));
    canvas.drawCircle(w / 2, h / 2, 25, fill("#3a070d"));
    canvas.drawCircle(w / 2, h / 2, 25, stroke("#e3c06a", 1.6));
    canvas.drawCircle(w / 2, h / 2, 20.5, stroke("#e3c06a", 0.7, 0.7));
    const petal = path("M0 -4 C4.4 -9 3.6 -15 0 -19 C-3.6 -15 -4.4 -9 0 -4 Z");
    for (let turn = 0; turn < 8; turn++) {
      canvas.save();
      canvas.translate(w / 2, h / 2);
      canvas.rotate(turn * 45, 0, 0);
      canvas.drawPath(petal, fill(turn % 2 ? "#c9973f" : "#f1d58a"));
      canvas.restore();
    }
    canvas.drawCircle(w / 2, h / 2, 3.6, fill("#f1d58a"));
    canvas.drawCircle(w / 2, h / 2, 1.6, fill("#6d1622"));
  });
}

function woodDisc(canvas: SkCanvas, size: number, seed: number) {
  const c = size / 2;
  const r = size / 2 - 3;
  const next = random(seed);
  canvas.drawCircle(c, c + 2.6, r, fill("#4f3115"));
  canvas.drawCircle(
    c,
    c,
    r,
    radial(c - r * 0.2, c - r * 0.45, r * 1.7, ["#f4dbab", "#dcb57e", "#b48550"], [0, 0.5, 1]),
  );
  canvas.save();
  canvas.clipPath(circlePath(c, c, r), ClipOp.Intersect, true);
  canvas.rotate(next() * 50 - 25, c, c);
  for (let line = 0; line < 44; line++) {
    const y = (line / 44) * size + next() * 2;
    const bend = (next() - 0.5) * 7;
    canvas.drawPath(
      path(`M-6 ${y} C${size * 0.3} ${y + bend} ${size * 0.7} ${y - bend} ${size + 6} ${y + 1}`),
      stroke(next() > 0.5 ? "#8a5a2a" : "#fff0cc", 0.35 + next() * 0.7, 0.1 + next() * 0.2),
    );
  }
  canvas.restore();
  canvas.drawPath(arc(c, c, r - 1.1, 150, 180), stroke("#fff3d0", 1.6, 0.55));
  canvas.drawPath(arc(c, c, r - 1.1, -30, 180), stroke("#6b4420", 1.8, 0.5));
  canvas.drawCircle(c, c, r * 0.8, stroke("#7a5226", 1, 0.5));
  canvas.drawCircle(c, c, r * 0.8 - 1, stroke("#fff0cc", 0.6, 0.35));
  return { c, r };
}

function disc(text: string, typeface: SkTypeface, blocked: boolean, seed: number) {
  const size = 84;
  return sprite(size, size, (canvas) => {
    const { c, r } = woodDisc(canvas, size, seed);
    if (!blocked) {
      centred(canvas, text, typeface, r * 1.22, c, c - 0.5, [
        [blurred(fill("#3b1c08", 0.55), 2.2), 0, 0.4],
        [fill("#fff1cf", 0.5), 0.5, 0.9],
        [fill("#27120a"), 0, 0],
      ]);
      return;
    }
    canvas.drawCircle(
      c,
      c,
      r,
      radial(c + 3, c + 2, r * 1.05, ["#0d0705f2", "#1c0f08e0", "#3a2212b0"], [0, 0.6, 1]),
    );
    const next = random(seed + 9);
    canvas.save();
    canvas.clipPath(circlePath(c, c, r), ClipOp.Intersect, true);
    for (let crack = 0; crack < 7; crack++) {
      const paint = stroke("#000000", 0.5 + next() * 0.6, 0.55);
      paint.setPathEffect(Skia.PathEffect.MakeDiscrete(3, 1.6, crack));
      const angle = next() * Math.PI * 2;
      const from = r * (0.1 + next() * 0.3);
      canvas.drawLine(
        c + Math.cos(angle) * from,
        c + Math.sin(angle) * from,
        c + Math.cos(angle + 0.3) * r,
        c + Math.sin(angle + 0.3) * r,
        paint,
      );
    }
    canvas.restore();
    centred(canvas, text, typeface, r * 1.22, c, c - 0.5, [
      [fill("#000000", 0.7), 0, -0.6],
      [fill("#5b4030", 0.75), 0, 0],
    ]);
    canvas.drawCircle(c, c, r - 0.6, stroke("#000000", 1.2, 0.5));
  });
}

function again() {
  const size = 84;
  return sprite(size, size, (canvas) => {
    const { c, r } = woodDisc(canvas, size, 77);
    const loop = arc(c, c, r * 0.42, -40, 270);
    const end = (230 * Math.PI) / 180;
    const [px, py] = [c + r * 0.42 * Math.cos(end), c + r * 0.42 * Math.sin(end)];
    const [tx, ty] = [-Math.sin(end), Math.cos(end)];
    const [nx, ny] = [Math.cos(end), Math.sin(end)];
    const head = path(
      `M${px + tx * 13} ${py + ty * 13} L${px + nx * 9 - tx * 2} ${py + ny * 9 - ty * 2} L${px - nx * 9 - tx * 2} ${py - ny * 9 - ty * 2} Z`,
    );
    canvas.drawPath(loop, blurred(stroke("#3b1c08", 6, 0.5), 2));
    canvas.drawPath(loop, stroke("#27120a", 5.2));
    canvas.drawPath(head, fill("#27120a"));
  });
}

function coin() {
  const size = 30;
  return sprite(size, size, (canvas) => {
    const c = size / 2;
    const r = size / 2 - 2;
    canvas.drawCircle(c, c + 1.7, r, fill("#6e440c"));
    canvas.drawCircle(
      c,
      c,
      r,
      radial(c - r * 0.35, c - r * 0.5, r * 1.8, ["#fff4b8", "#f0c452", "#a9741a"], [0, 0.45, 1]),
    );
    canvas.drawPath(arc(c, c, r - 0.9, 160, 170), stroke("#fffbe0", 1.3, 0.8));
    canvas.drawPath(arc(c, c, r - 0.9, -20, 170), stroke("#7a4e10", 1.4, 0.65));
    canvas.drawCircle(c, c, r * 0.66, stroke("#8c5c12", 0.8, 0.7));
    for (let turn = 0; turn < 8; turn++) {
      const angle = (turn * Math.PI) / 4;
      const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
      canvas.drawLine(
        c + dx * r * 0.2,
        c + dy * r * 0.2,
        c + dx * r * 0.52,
        c + dy * r * 0.52,
        stroke("#8c5c12", 1.5, 0.75),
      );
      canvas.drawLine(
        c + dx * r * 0.2 + 0.5,
        c + dy * r * 0.2 + 0.6,
        c + dx * r * 0.52 + 0.5,
        c + dy * r * 0.52 + 0.6,
        stroke("#fff7cf", 0.6, 0.6),
      );
    }
    canvas.drawCircle(c, c, r * 0.16, fill("#8c5c12", 0.85));
  });
}

function frame() {
  const size = 76;
  return sprite(size, size, (canvas) => {
    const c = size / 2;
    const r = size / 2 - 3;
    const band = r * 0.2;
    canvas.drawCircle(c, c + 2.4, r - band / 2, stroke("#3a270b", band));
    canvas.drawCircle(
      c,
      c,
      r - band,
      radial(c, c, r - band, ["#00000000", "#00000000", "#000000b0"], [0, 0.7, 1]),
    );
    const ring = sweep(c, c, [
      "#f8e29a",
      "#b98c36",
      "#6e4f1c",
      "#c9a24b",
      "#fbe8a6",
      "#a67a2b",
      "#5e4217",
      "#c9a24b",
      "#f8e29a",
    ]);
    ring.setStyle(PaintStyle.Stroke);
    ring.setStrokeWidth(band);
    canvas.drawCircle(c, c, r - band / 2, ring);
    canvas.drawCircle(c, c, r - 0.5, stroke("#fff6cf", 0.9, 0.55));
    canvas.drawCircle(c, c, r - band + 0.4, stroke("#2e1d06", 1.3, 0.8));
    for (let bead = 0; bead < 28; bead++) {
      const angle = (bead / 28) * Math.PI * 2;
      const [x, y] = [c + Math.cos(angle) * (r - band / 2), c + Math.sin(angle) * (r - band / 2)];
      canvas.drawCircle(x + 0.4, y + 0.5, 1.25, fill("#4a3210", 0.8));
      canvas.drawCircle(x, y, 1.15, fill("#fff0b8", 0.95));
    }
  });
}

function plate() {
  const [w, h] = [88, 24];
  return sprite(w, h, (canvas) => {
    const face = rrect(1, 1, w - 2, h - 4, 3);
    canvas.drawRRect(rrect(1, 3, w - 2, h - 4, 3), fill("#3a270b"));
    canvas.drawRRect(face, linear(0, 0, 0, h, ["#f6e09a", "#cba650", "#9c7428"]));
    canvas.save();
    canvas.clipRRect(face, ClipOp.Intersect, true);
    const next = random(5);
    for (let line = 0; line < h; line += 0.7)
      canvas.drawLine(
        0,
        line,
        w,
        line,
        stroke(next() > 0.5 ? "#fff6d0" : "#5e4217", 0.35, next() * 0.22),
      );
    canvas.restore();
    canvas.drawRRect(rrect(1.5, 1.5, w - 3, h - 5, 2.6), stroke("#fff6cf", 0.8, 0.6));
    canvas.drawRRect(rrect(3.4, 3.4, w - 6.8, h - 8.8, 1.6), stroke("#5e4217", 0.6, 0.55));
    for (const x of [7.5, w - 7.5]) {
      canvas.drawCircle(
        x,
        h / 2 - 1,
        2.1,
        radial(x - 0.6, h / 2 - 1.8, 3, ["#fff0b8", "#6e4f1c"], null),
      );
      canvas.drawLine(x - 1.3, h / 2 - 1.7, x + 1.3, h / 2 - 0.3, stroke("#2e1d06", 0.7, 0.9));
    }
  });
}

function token(high: boolean) {
  const size = 48;
  return sprite(size, size, (canvas) => {
    const c = size / 2;
    const r = size / 2 - 3;
    canvas.drawCircle(c, c + 2.2, r, fill(high ? "#6e440c" : "#0c0b0d"));
    canvas.drawCircle(
      c,
      c,
      r,
      high
        ? radial(
            c - r * 0.35,
            c - r * 0.5,
            r * 1.8,
            ["#fff4b8", "#f0c452", "#a9741a"],
            [0, 0.45, 1],
          )
        : radial(
            c - r * 0.35,
            c - r * 0.5,
            r * 1.8,
            ["#6b6468", "#39343a", "#18161a"],
            [0, 0.45, 1],
          ),
    );
    canvas.drawPath(arc(c, c, r - 1.1, 160, 170), stroke(high ? "#fffbe0" : "#a39ca0", 1.5, 0.7));
    canvas.drawPath(arc(c, c, r - 1.1, -20, 170), stroke(high ? "#7a4e10" : "#000000", 1.6, 0.6));
    canvas.drawCircle(c, c, r * 0.76, stroke(high ? "#8c5c12" : "#c9a24b", 0.9, 0.7));
    canvas.save();
    canvas.rotate(high ? 0 : 180, c, c);
    const arrow = path(
      `M${c} ${c - r * 0.5} L${c + r * 0.46} ${c} L${c + r * 0.17} ${c} L${c + r * 0.17} ${c + r * 0.48} L${c - r * 0.17} ${c + r * 0.48} L${c - r * 0.17} ${c} L${c - r * 0.46} ${c} Z`,
    );
    canvas.drawPath(arrow, fill(high ? "#fff7cf" : "#000000", 0.5));
    canvas.translate(-0.5, high ? -0.7 : 0.7);
    canvas.drawPath(arrow, fill(high ? "#6e440c" : "#e3c06a"));
    canvas.restore();
  });
}

function chalk(
  width: number,
  height: number,
  svg: string,
  weight: number,
  seed: number,
  color = "#f2ead8",
) {
  return sprite(width, height, (canvas) => {
    const line = path(svg);
    const soft = blurred(stroke(color, weight * 1.9, 0.22), 1.2);
    canvas.drawPath(line, soft);
    for (let pass = 0; pass < 3; pass++) {
      const paint = stroke(color, weight * (0.9 - pass * 0.2), 0.5);
      paint.setPathEffect(Skia.PathEffect.MakeDiscrete(2.2, 0.75, seed + pass));
      canvas.drawPath(line, paint);
    }
  });
}

function slot() {
  const [w, h] = [36, 54];
  return sprite(w, h, (canvas) => {
    const outline = Skia.PathBuilder.Make()
      .addRRect(rrect(3, 3, w - 6, h - 6, 3.5))
      .build();
    for (let pass = 0; pass < 2; pass++) {
      const paint = stroke("#f2ead8", 1.2 - pass * 0.4, 0.3);
      paint.setPathEffect(
        Skia.PathEffect.MakeCompose(
          Skia.PathEffect.MakeDiscrete(2.4, 0.6, 3 + pass),
          Skia.PathEffect.MakeDash([5, 3.2], pass * 2),
        ),
      );
      canvas.drawPath(outline, paint);
    }
  });
}

function target() {
  const size = 64;
  return sprite(size, size, (canvas) => {
    const outline = circlePath(size / 2, size / 2, size / 2 - 5);
    for (let pass = 0; pass < 2; pass++) {
      const paint = stroke("#f2ead8", 1.5 - pass * 0.4, 0.5);
      paint.setPathEffect(
        Skia.PathEffect.MakeCompose(
          Skia.PathEffect.MakeDiscrete(2.4, 0.7, 11 + pass),
          Skia.PathEffect.MakeDash([6, 4], pass * 2),
        ),
      );
      canvas.drawPath(outline, paint);
    }
  });
}

function glow(color: string) {
  const size = 96;
  return sprite(size, size, (canvas) => {
    canvas.drawCircle(
      size / 2,
      size / 2,
      size / 2,
      radial(
        size / 2,
        size / 2,
        size / 2,
        [`${color}d0`, `${color}60`, `${color}00`],
        [0, 0.45, 1],
      ),
    );
  });
}

function aura() {
  const size = 96;
  return sprite(size, size, (canvas) => {
    canvas.drawCircle(
      size / 2,
      size / 2,
      size / 2,
      radial(
        size / 2,
        size / 2,
        size / 2,
        ["#ffcf7a00", "#ffcf7a00", "#ffd98ae0", "#ffb45e50", "#ffb45e00"],
        [0, 0.52, 0.6, 0.76, 1],
      ),
    );
  });
}

function puff() {
  const size = 96;
  return sprite(size, size, (canvas) => {
    canvas.drawCircle(
      size / 2,
      size / 2,
      size / 2,
      radial(
        size / 2,
        size / 2,
        size / 2,
        ["#f6e6c400", "#f6e6c400", "#f6e6c470", "#f6e6c400"],
        [0, 0.55, 0.8, 1],
      ),
    );
  });
}

function sheen() {
  const [w, h] = [50, 80];
  return sprite(w, h, (canvas) => {
    canvas.drawRect(
      Skia.XYWHRect(0, 0, w, h),
      linear(0, 0, w * 0.9, h, ["#fff8e62e", "#fff8e600", "#3a1c0000", "#3a1c0038"]),
    );
  });
}

function shade() {
  const size = 64;
  return sprite(size, size, (canvas) => {
    canvas.drawCircle(size / 2, size / 2, size / 2, fill("#050201"));
  });
}

export function makeSprites(numeral: SkTypeface) {
  return {
    back: cardBack(),
    discs: Array.from({ length: 7 }, (_, n) => disc(String(n), numeral, false, n + 1)),
    blocked: Array.from({ length: 7 }, (_, n) => disc(String(n), numeral, true, n + 1)),
    again: again(),
    coin: coin(),
    frame: frame(),
    plate: plate(),
    high: token(true),
    low: token(false),
    slot: slot(),
    target: target(),
    tick: chalk(40, 40, "M7 22 C11 25 14 29 16 33 C21 22 27 13 34 7", 3.4, 21),
    cross: chalk(40, 40, "M8 8 C16 15 24 24 32 33 M32 7 C24 16 15 25 8 33", 3.2, 31, "#f0b6a4"),
    bigTick: chalk(150, 150, "M26 82 C41 94 52 109 60 124 C79 82 101 49 128 26", 9, 23),
    bigCross: chalk(
      150,
      150,
      "M30 30 C60 56 90 90 120 124 M120 26 C90 60 56 94 30 124",
      8.5,
      33,
      "#f0b6a4",
    ),
    glow: glow("#ffc56b"),
    aura: aura(),
    puff: puff(),
    sheen: sheen(),
    shade: shade(),
  };
}
