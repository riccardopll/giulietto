export type Geometry = ReturnType<typeof geometry>;

const SIN = 0.62;
const COS = Math.sqrt(1 - SIN * SIN);
export const TABLE_TILT = (Math.acos(SIN) * 180) / Math.PI;

export function geometry(width: number, height: number, top: number, bottom: number) {
  const u = width / 402;
  const cx = width / 2;
  const cy = Math.round(height * 0.515);
  const radius = 232 * u;
  const distance = 980 * u;

  function project(x: number, z: number) {
    const s = distance / (distance + z * COS);
    return { x: cx + x * s, y: cy - z * SIN * s, s };
  }

  const far = project(0, radius);
  const near = project(0, -radius);
  const oval = {
    cx,
    cy: (far.y + near.y) / 2,
    rx: radius * 1.03,
    ry: (near.y - far.y) / 2,
  };

  const cardW = 124 * u;
  const cardH = cardW * 1.6;
  const frameW = 104 * u;
  const frameH = 128 * u;
  const centreY = Math.max(top + 22 * u, 84 * u) + frameH / 2;
  const sideY = centreY + 58 * u;
  const seats = [
    { x: cx, y: oval.cy + oval.ry - 50 * u, side: 0 },
    { x: 66 * u, y: sideY, side: -1 },
    { x: cx, y: centreY, side: 0 },
    { x: width - 66 * u, y: sideY, side: 1 },
  ];
  const slots = [
    project(0, -84 * u),
    project(-100 * u, 0),
    project(0, 80 * u),
    project(100 * u, 0),
  ];
  const piles = [
    project(0, -radius * 1.5),
    project(-130 * u, 106 * u),
    project(0, 182 * u),
    project(130 * u, 106 * u),
  ];
  const place = {
    plaque: { x: cx - 106 * u, y: seats[0].y - 13 * u },
    roses: { x: cx + 106 * u, y: seats[0].y - 9 * u },
  };

  return {
    u,
    width,
    height,
    top,
    bottom,
    cx,
    cy,
    radius,
    distance,
    oval,
    project,
    cardW,
    cardH,
    frameW,
    frameH,
    seats,
    slots,
    piles,
    place,
    deck: project(0, 8 * u),
    lamp: { x: cx, y: -70 * u },
  };
}
