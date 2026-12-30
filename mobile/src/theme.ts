export const ink = "#120833";
export const font = "LilitaOne_400Regular";
export const smooth = { transform: [{ rotate: "0.01deg" }] };

export const colors = {
  night: "#150a3d",
  dusk: "#2a1378",
  violet: "#3d20ab",
  floor: "#34199a",
  floorLight: "#5230d6",
  tile: "#5f39ea",
  glow: "#8a5cff",
  lilac: "#b9a6ff",
  white: "#ffffff",
  black: "#000000",
  paper: "#fffdf1",
  heart: "#ff3f7c",
  warn: "#ff3355",
  unlit: "#7d2350",
  socket: "#24115f",
  muted: "#7a69c4",
  ash: "#8f8b9c",
  shine: "#fff3a0",
  skyBlue: "#2aa8ff",
  skyPink: "#ff3f9d",
};

export const seatColors = ["#ffe23a", "#ff6b5e", "#3bd9ff", "#3df0a6", "#ff9a2e", "#ff7de6"];
export const chairColors = (chairs: string) =>
  [...chairs].map((chair) => seatColors[Number(chair)]);

export function fade(color: string, alpha: number) {
  const [red, green, blue] = [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16));
  return `rgba(${red},${green},${blue},${alpha})`;
}

export const textSize = {
  display: 44,
  title: 34,
  heading: 26,
  number: 23,
  label: 19,
  body: 17,
  note: 15,
  caption: 13,
  tag: 11,
};

export const buttonSize = { hero: 84, large: 66, medium: 54, small: 44, corner: 30 };

const surfaces = {
  row: { radius: 18, drop: 5, rim: 3 },
  card: { radius: 22, drop: 6, rim: 4 },
  sheet: { radius: 26, drop: 8, rim: 5 },
};

export function surface(kind: keyof typeof surfaces, scale: number) {
  const { radius, drop, rim } = surfaces[kind];
  return { radius: radius * scale, drop: drop * scale, rim };
}
