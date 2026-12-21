export const API_URL = (
  process.env.EXPO_PUBLIC_API_URL ||
  (__DEV__ ? "http://localhost:5173" : "https://giulietto.online")
).replace(/\/+$/, "");
export const DEV_TOOLS = process.env.EXPO_PUBLIC_DEV_TOOLS === "1";
export const INVITE_URL = "https://giulietto.online/?table=";
