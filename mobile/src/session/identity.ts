import { getRandomValues } from "expo-crypto";
import * as SecureStore from "expo-secure-store";

const KEYS = {
  token: "giulietto-token",
  name: "giulietto-name",
  room: "giulietto-room",
  login: "giulietto-login",
  locale: "giulietto-locale",
  tutorial: "giulietto-tutorial",
};
const NONE = "-";

export function recall(key: keyof typeof KEYS) {
  try {
    const value = SecureStore.getItem(KEYS[key]);
    return value && value !== NONE ? value : "";
  } catch {
    return "";
  }
}

export function remember(key: keyof typeof KEYS, value: string) {
  try {
    SecureStore.setItem(KEYS[key], value || NONE);
  } catch {}
}

export function newToken() {
  return Array.from(getRandomValues(new Uint8Array(32)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

export function restore() {
  const saved = recall("token");
  const token = /^[0-9a-f-]{36,129}$/i.test(saved) ? saved : newToken();
  remember("token", token);
  return {
    token,
    name: recall("name").trim().slice(0, 20),
    room: recall("room"),
    loggedIn: recall("login") !== "",
  };
}
