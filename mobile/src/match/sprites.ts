import {
  BlendMode,
  BlurStyle,
  ClipOp,
  PaintStyle,
  Skia,
  StrokeCap,
  StrokeJoin,
  type SkCanvas,
  type SkPath,
} from "@shopify/react-native-skia";
import { logos as brands, type Provider } from "../../../src/shared/login";
import { colors, fade, ink, seatColors } from "../theme";
import { WAVES } from "./waves";

const HEART =
  "M50 90 C22 68 6 50 6 31 C6 15 18 6 30 6 C40 6 47 12 50 21 C53 12 60 6 70 6 C82 6 94 15 94 31 C94 50 78 68 50 90 Z";
const SPARK = "M50 2 C54 32 68 46 98 50 C68 54 54 68 50 98 C46 68 32 54 2 50 C32 46 46 32 50 2 Z";
const CROWN = "M10 84 L4 26 L28 48 L50 8 L72 48 L96 26 L90 84 Z";
const ARROW = "M50 6 L94 52 L68 52 L68 94 L32 94 L32 52 L6 52 Z";
const CROSS = "M26 26 L74 74 M74 26 L26 74";
const CHAT =
  "M27 8 H73 C88 8 95 15 95 28 V50 C95 63 88 70 73 70 H71 L70 87 C70 91 66 92 63 89 L45 70 H27 C12 70 5 63 5 50 V28 C5 15 12 8 27 8 Z";
const PORTRAIT = Skia.RRectXY(Skia.XYWHRect(0, 0, 100, 100), 25, 25);

function fill(color: string) {
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setColor(Skia.Color(color));
  return paint;
}

function line(color: string, width: number) {
  const paint = fill(color);
  paint.setStyle(PaintStyle.Stroke);
  paint.setStrokeWidth(width);
  paint.setStrokeJoin(StrokeJoin.Round);
  paint.setStrokeCap(StrokeCap.Round);
  return paint;
}

function path(svg: string) {
  return Skia.Path.MakeFromSVGString(svg)!;
}

function image(width: number, height: number, draw: (canvas: SkCanvas) => void) {
  const surface = Skia.Surface.Make(width, height)!;
  draw(surface.getCanvas());
  surface.flush();
  return surface.makeImageSnapshot();
}

function sprite(width: number, height: number, draw: (canvas: SkCanvas) => void) {
  return `data:image/png;base64,${image(width, height, draw).encodeToBase64()}`;
}

function chunky(canvas: SkCanvas, shape: SkPath, color: string, outline = 13, drop = 7) {
  canvas.save();
  canvas.translate(0, drop);
  canvas.drawPath(shape, line(ink, outline));
  canvas.drawPath(shape, fill(ink));
  canvas.restore();
  canvas.drawPath(shape, line(ink, outline));
  canvas.drawPath(shape, fill(color));
}

function icon(draw: (canvas: SkCanvas) => void) {
  return sprite(360, 360, (canvas) => {
    canvas.scale(3, 3);
    canvas.translate(10, 8);
    draw(canvas);
  });
}

function plain(draw: (canvas: SkCanvas) => void) {
  return sprite(100, 100, draw);
}

function heart(color: string, glint: boolean) {
  return icon((canvas) => {
    chunky(canvas, path(HEART), color);
    if (!glint) return;
    canvas.save();
    canvas.rotate(-32, 28, 28);
    canvas.drawOval(Skia.XYWHRect(18, 20, 22, 12), fill(fade(colors.white, 0.85)));
    canvas.restore();
  });
}

function chat(color: string) {
  return icon((canvas) => {
    chunky(canvas, path(CHAT), color);
    for (const x of [21, 43, 65]) {
      canvas.drawRRect(Skia.RRectXY(Skia.XYWHRect(x, 33, 14, 14), 5, 5), fill(ink));
    }
  });
}

function arrow(color: string, down: boolean) {
  return icon((canvas) => {
    if (down) canvas.rotate(180, 50, 50);
    chunky(canvas, path(ARROW), color, 13, down ? -7 : 7);
  });
}

function stroked(svg: string, color: string) {
  return icon((canvas) => {
    const shape = path(svg);
    canvas.save();
    canvas.translate(0, 7);
    canvas.drawPath(shape, line(ink, 32));
    canvas.restore();
    canvas.drawPath(shape, line(ink, 32));
    canvas.drawPath(shape, line(color, 17));
  });
}

function star(points: number, outer: number, inner: number) {
  let shape = "";
  for (let index = 0; index < points * 2; index++) {
    const angle = (index * Math.PI) / points;
    const radius = index % 2 ? inner : outer;
    shape += `${index ? "L" : "M"}${(Math.cos(angle) * radius).toFixed(1)} ${(Math.sin(angle) * radius).toFixed(1)}`;
  }
  return `${shape}Z`;
}

function sun(color: string) {
  return sprite(360, 360, (canvas) => {
    canvas.scale(3, 3);
    canvas.translate(60, 60);
    const shape = path(star(12, 56, 44));
    canvas.drawPath(shape, fill(color));
    canvas.drawPath(shape, line(ink, 4.5));
  });
}

function back() {
  return sprite(450, 720, (canvas) => {
    canvas.scale(1.5, 1.5);
    const frame = Skia.RRectXY(Skia.XYWHRect(0, 0, 300, 480), 26, 26);
    canvas.drawRRect(frame, fill(colors.violet));
    canvas.save();
    canvas.clipRRect(frame, ClipOp.Intersect, true);
    const band = line(colors.floorLight, 30);
    for (let offset = -480; offset < 400; offset += 76)
      canvas.drawLine(offset, 480, offset + 480, 0, band);
    canvas.restore();
    canvas.drawRRect(Skia.RRectXY(Skia.XYWHRect(22, 22, 256, 436), 16, 16), line(ink, 7));
    canvas.drawCircle(150, 247, 92, fill(ink));
    canvas.drawCircle(150, 240, 92, fill(ink));
    canvas.drawCircle(150, 240, 80, fill(seatColors[1]));
    canvas.drawCircle(150, 240, 62, fill(ink));
    canvas.save();
    canvas.translate(150 - 62, 240 - 62);
    canvas.scale(1.24, 1.24);
    canvas.drawPath(path(SPARK), fill(seatColors[0]));
    canvas.restore();
    const corners = [
      [58, 62, seatColors[2]],
      [242, 62, seatColors[3]],
      [58, 418, seatColors[3]],
      [242, 418, seatColors[2]],
    ] as const;
    for (const [x, y, color] of corners) {
      canvas.save();
      canvas.translate(x - 19, y - 19);
      canvas.scale(0.38, 0.38);
      canvas.drawPath(path(SPARK), line(ink, 22));
      canvas.drawPath(path(SPARK), fill(color));
      canvas.restore();
    }
  });
}

function bust() {
  return sprite(300, 300, (canvas) => {
    canvas.scale(3, 3);
    canvas.clipRRect(PORTRAIT, ClipOp.Intersect, true);
    const body = path("M11 112 C11 80 27 65 50 65 C73 65 89 80 89 112 Z");
    canvas.drawPath(body, line(ink, 7));
    canvas.drawPath(body, fill(colors.paper));
    canvas.drawCircle(50, 39, 19, line(ink, 7));
    canvas.drawCircle(50, 39, 19, fill(colors.paper));
  });
}

function crown() {
  return icon((canvas) => {
    chunky(canvas, path(CROWN), seatColors[0]);
    for (const [x, y] of [
      [4, 26],
      [50, 8],
      [96, 26],
    ]) {
      canvas.drawCircle(x, y, 9, fill(ink));
      canvas.drawCircle(x, y, 5, fill(colors.white));
    }
    canvas.drawCircle(50, 62, 8, fill(colors.heart));
    canvas.drawCircle(28, 66, 5, fill(seatColors[2]));
    canvas.drawCircle(72, 66, 5, fill(seatColors[2]));
  });
}

function lines(svg: string, width: number) {
  return sprite(240, 240, (canvas) => {
    canvas.scale(2.4, 2.4);
    canvas.drawPath(path(svg), line(ink, width));
  });
}

function robot() {
  return sprite(300, 300, (canvas) => {
    canvas.scale(3, 3);
    canvas.clipRRect(PORTRAIT, ClipOp.Intersect, true);
    const body = path("M14 112 C14 88 30 82 50 82 C70 82 86 88 86 112 Z");
    canvas.drawPath(body, line(ink, 7));
    canvas.drawPath(body, fill(colors.paper));
    canvas.drawLine(50, 24, 50, 13, line(ink, 7));
    canvas.drawCircle(50, 11, 7, fill(ink));
    canvas.drawCircle(50, 11, 3.2, fill(colors.heart));
    const ears = Skia.RRectXY(Skia.XYWHRect(11, 40, 78, 20), 7, 7);
    canvas.drawRRect(ears, line(ink, 7));
    canvas.drawRRect(ears, fill(colors.lilac));
    const head = Skia.RRectXY(Skia.XYWHRect(21, 24, 58, 50), 15, 15);
    canvas.drawRRect(head, line(ink, 7));
    canvas.drawRRect(head, fill(colors.paper));
    canvas.drawCircle(38, 45, 7.5, fill(ink));
    canvas.drawCircle(62, 45, 7.5, fill(ink));
    canvas.drawCircle(40, 43, 2.4, fill(colors.white));
    canvas.drawCircle(64, 43, 2.4, fill(colors.white));
    canvas.drawLine(39, 62, 61, 62, line(ink, 6));
  });
}

function cards() {
  return sprite(240, 240, (canvas) => {
    canvas.scale(2.4, 2.4);
    const card = Skia.RRectXY(Skia.XYWHRect(-22, -34, 44, 68), 8, 8);
    const gap = line(ink, 9);
    gap.setBlendMode(BlendMode.Clear);
    const hole = fill(ink);
    hole.setBlendMode(BlendMode.Clear);
    canvas.save();
    canvas.translate(35, 50);
    canvas.rotate(-14, 0, 0);
    canvas.drawRRect(card, fill(ink));
    canvas.restore();
    canvas.translate(62, 53);
    canvas.rotate(12, 0, 0);
    canvas.drawRRect(card, gap);
    canvas.drawRRect(card, fill(ink));
    canvas.translate(-16, -16);
    canvas.scale(0.32, 0.32);
    canvas.drawPath(path(SPARK), hole);
  });
}

function deck() {
  return sprite(240, 240, (canvas) => {
    canvas.scale(4, 4);
    const card = Skia.RRectXY(Skia.XYWHRect(-13, -19, 26, 38), 6, 6);
    const place = (x: number, turn: number, color: string) => {
      canvas.save();
      canvas.translate(x, 30);
      canvas.rotate(turn, 0, 0);
      canvas.drawRRect(card, fill(color));
      canvas.drawRRect(card, line(ink, 5));
    };
    place(21, -13, colors.paper);
    canvas.restore();
    place(39, 9, seatColors[0]);
    canvas.translate(-10, -10);
    canvas.scale(0.2, 0.2);
    canvas.drawPath(path(SPARK), fill(colors.white));
    canvas.restore();
  });
}

function clock() {
  return sprite(240, 240, (canvas) => {
    canvas.scale(4, 4);
    canvas.drawPath(path("M23 6 H37 M30 6 V12"), line(ink, 6));
    canvas.drawCircle(30, 33, 20, fill(colors.paper));
    canvas.drawCircle(30, 33, 20, line(ink, 5));
    canvas.drawPath(path("M30 21 V33 L38 38"), line(colors.heart, 5));
  });
}

function outlined(color: string, shapes: string[], bars = "") {
  return icon((canvas) => {
    for (const [drop, tint, edge] of [
      [7, ink, 13],
      [0, ink, 13],
      [0, color, 0],
    ] as const) {
      canvas.save();
      canvas.translate(0, drop);
      canvas.drawPath(path(bars), line(tint, 9 + edge));
      for (const svg of shapes) {
        canvas.drawPath(path(svg), line(tint, 5 + edge));
        canvas.drawPath(path(svg), fill(tint));
      }
      canvas.restore();
    }
  });
}

function people() {
  return sprite(240, 240, (canvas) => {
    canvas.scale(2.4, 2.4);
    const gap = line(ink, 21);
    gap.setBlendMode(BlendMode.Clear);
    const far = ["M71 24 A14 14 0 1 1 70.9 24 Z", "M46 80 C46 66 56 60 71 60 C86 60 94 68 94 80 Z"];
    const near = ["M37 16 A17 17 0 1 1 36.9 16 Z", "M8 84 C8 68 20 60 37 60 C54 60 66 68 66 84 Z"];
    for (const svg of far) {
      canvas.drawPath(path(svg), line(ink, 7));
      canvas.drawPath(path(svg), fill(ink));
    }
    for (const svg of near) canvas.drawPath(path(svg), gap);
    for (const svg of near) {
      canvas.drawPath(path(svg), line(ink, 7));
      canvas.drawPath(path(svg), fill(ink));
    }
  });
}

function gear() {
  return sprite(240, 240, (canvas) => {
    canvas.scale(2.6, 2.6);
    canvas.translate(46, 46);
    const corners = Array.from({ length: 24 }, (_, index) => {
      const [reach, turn] = [
        [26, -0.66],
        [37, -0.38],
        [37, 0.38],
        [26, 0.66],
      ][index % 4];
      const angle = ((Math.floor(index / 4) * 2 + turn) * Math.PI) / 6;
      return `${Math.sin(angle) * reach} ${-Math.cos(angle) * reach}`;
    });
    const shape = path(`M${corners.join(" L")} Z`);
    canvas.drawPath(shape, line(ink, 9));
    canvas.drawPath(shape, fill(ink));
    const hole = fill(ink);
    hole.setBlendMode(BlendMode.Clear);
    canvas.drawCircle(0, 0, 13, hole);
  });
}

const HANDLES = "M28 22 H12 C10 44 20 52 36 54 M72 22 H88 C90 44 80 52 64 54";
const CUP = [
  "M28 14 H72 V34 C72 52 62 62 50 62 C38 62 28 52 28 34 Z",
  "M46 60 H54 V78 H46 Z",
  "M32 82 H68 V86 H32 Z",
];
const PERSON = ["M50 12 A19 19 0 1 1 49.9 12 Z", "M16 86 C16 68 30 60 50 60 C70 60 84 68 84 86 Z"];

function trophy() {
  return sprite(240, 240, (canvas) => {
    canvas.scale(2.4, 2.4);
    canvas.drawPath(path(HANDLES), line(ink, 8));
    for (const svg of CUP) {
      canvas.drawPath(path(svg), line(ink, 8));
      canvas.drawPath(path(svg), fill(ink));
    }
  });
}

function flag() {
  return icon((canvas) => {
    chunky(canvas, path("M30 12 L84 28 L30 50 Z"), colors.white);
    canvas.save();
    canvas.translate(0, 7);
    canvas.drawLine(26, 12, 26, 86, line(ink, 19));
    canvas.restore();
    canvas.drawLine(26, 12, 26, 86, line(ink, 19));
    canvas.drawLine(26, 12, 26, 86, line(colors.lilac, 8));
  });
}

function wifi(canvas: SkCanvas, y: number, scale: number, color: string, rim = 0) {
  canvas.save();
  canvas.translate(50, y);
  canvas.scale(scale, scale);
  if (rim)
    for (const wave of WAVES) canvas.drawPath(path(wave.path), line(ink, wave.width + rim * 2));
  for (const wave of WAVES) canvas.drawPath(path(wave.path), line(color, wave.width));
  canvas.restore();
}

function offline() {
  return icon((canvas) => {
    canvas.drawCircle(50, 54, 46, fill(ink));
    canvas.drawCircle(50, 48, 46, fill(ink));
    canvas.drawCircle(50, 48, 38, fill(colors.white));
    wifi(canvas, 68, 0.42, ink);
    canvas.drawLine(31, 27, 69, 70, line(colors.white, 15));
    canvas.drawLine(31, 27, 69, 70, line(colors.warn, 8));
  });
}

function unplugged() {
  return icon((canvas) => {
    wifi(canvas, 82, 0.66, colors.paper, 7);
    canvas.drawLine(18, 14, 82, 88, line(ink, 19));
    canvas.drawLine(18, 14, 82, 88, line(colors.warn, 10));
  });
}

function eye() {
  return icon((canvas) => {
    const shape = path("M8 50 Q50 10 92 50 Q50 90 8 50 Z");
    canvas.save();
    canvas.translate(0, 6);
    canvas.drawPath(shape, line(ink, 27));
    canvas.restore();
    canvas.drawPath(shape, line(ink, 27));
    canvas.drawPath(shape, fill(ink));
    canvas.drawPath(shape, line(colors.white, 10));
    canvas.drawCircle(50, 50, 13, fill(colors.white));
  });
}

function dial() {
  return icon((canvas) => {
    canvas.drawCircle(50, 55, 46, fill(ink));
    canvas.drawCircle(50, 48, 46, fill(ink));
    canvas.drawCircle(50, 48, 34, fill(colors.paper));
    canvas.drawPath(path("M50 28 V50 L63 58"), line(ink, 10));
  });
}

function shade() {
  return sprite(300, 222, (canvas) => {
    canvas.scale(3, 3);
    const paint = fill(ink);
    paint.setAlphaf(0.92);
    paint.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, 5, true));
    canvas.drawRRect(Skia.RRectXY(Skia.XYWHRect(12, 12, 76, 50), 16, 16), paint);
  });
}

function spark(color: string) {
  return icon((canvas) => chunky(canvas, path(SPARK), color, 11, 5));
}

function logo(provider: Provider) {
  const { size, shapes } = brands[provider];
  return sprite(144, 144, (canvas) => {
    canvas.scale(144 / size, 144 / size);
    for (const { d, color } of shapes) canvas.drawPath(path(d), fill(color));
  });
}

export const MOTE = 64;

export const textures = {
  mote: image(MOTE, MOTE, (canvas) => {
    canvas.scale(MOTE / 2, MOTE / 2);
    canvas.translate(1, 1);
    canvas.drawPath(path("M0 -1Q0 0 1 0Q0 0 0 1Q0 0 -1 0Q0 0 0 -1Z"), fill(colors.lilac));
  }),
  mark: image(540, 540, (canvas) => {
    canvas.translate(270, 270);
    canvas.drawPath(path(star(4, 270, 70)), fill(colors.white));
  }),
};

export const logos = {
  apple: logo("apple"),
  google: logo("google"),
};

export const glyphs = {
  cards: cards(),
  trophy: trophy(),
  people: people(),
  gear: gear(),
  back: lines("M60 20 L30 50 L60 80", 17),
  next: lines("M40 20 L70 50 L40 80", 17),
  enter: lines("M54 16 H80 V84 H54 M14 50 H58 M40 31 L59 50 L40 69", 13),
  exit: lines("M46 16 H20 V84 H46 M42 50 H86 M68 31 L87 50 L68 69", 13),
  plus: lines("M50 20 V80 M20 50 H80", 17),
  minus: lines("M20 50 H80", 17),
  close: lines(CROSS, 17),
  share: lines("M50 60 V14 M31 32 L50 13 L69 32 M22 50 V84 H78 V50", 13),
  pencil: lines("M66 18 L82 34 L38 78 L16 84 L22 62 Z M56 28 L72 44", 11),
  help: lines("M32 36 C32 10 70 12 68 36 C67 50 50 50 50 64 M50 84 V84.1", 14),
  globe: lines(
    "M50 14 A36 36 0 1 0 50.01 14 M50 14 C28 34 28 66 50 86 C72 66 72 34 50 14 M14 50 H86",
    9,
  ),
  bell: lines("M50 12 V20 M16 70 H84 M26 70 V46 A24 24 0 0 1 74 46 V70 M42 86 H58", 11),
  mail: lines("M14 26 H86 V76 H14 Z M16 28 L50 56 L84 28", 11),
  shield: lines(
    "M50 12 L82 24 V48 C82 68 68 80 50 88 C32 80 18 68 18 48 V24 Z M36 50 L47 61 L66 40",
    11,
  ),
  bin: lines("M18 28 H82 M38 26 V14 H62 V26 M28 30 L32 86 H68 L72 30 M44 44 V70 M56 44 V70", 10),
};

export const sprites = {
  robot: robot(),
  flag: flag(),
  offline: offline(),
  unplugged: unplugged(),
  eye: eye(),
  shade: shade(),
  spark: spark(seatColors[0]),
  back: back(),
  avatar: bust(),
  heart: heart(colors.heart, true),
  socket: heart(colors.socket, false),
  dial: dial(),
  deck: deck(),
  clock: clock(),
  cup: outlined(seatColors[0], CUP, HANDLES),
  player: outlined(seatColors[2], PERSON),
  crown: crown(),
  suns: Object.fromEntries(
    [seatColors[0], seatColors[2], seatColors[4], colors.tile].map((color) => [color, sun(color)]),
  ),
  high: arrow(seatColors[0], false),
  low: arrow(seatColors[2], true),
  cross: stroked(CROSS, colors.warn),
  chat: chat(colors.white),
  chatOn: chat(seatColors[0]),
  won: plain((canvas) => canvas.drawPath(path(SPARK), fill(colors.white))),
  over: plain((canvas) => canvas.drawPath(path(CROSS), line(colors.white, 20))),
};
