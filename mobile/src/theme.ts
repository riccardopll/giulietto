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
  paper: "#fffdf1",
  heart: "#ff3f7c",
  warn: "#ff3355",
  socket: "#24115f",
  muted: "#7a69c4",
  faint: "#ad9ef0",
  hint: "#6f5dbb",
  scrim: "rgba(18,8,51,0.78)",
};

export const seatColors = ["#ffe23a", "#ff6b5e", "#3bd9ff", "#3df0a6", "#ff9a2e", "#ff7de6"];
export const chairColors = (chairs: string) =>
  [...chairs].map((chair) => seatColors[Number(chair)]);
