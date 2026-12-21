import { getRandomValues } from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import { isAvatar, type AvatarId } from "../../../src/shared/avatars";

const KEYS = {
  token: "giulietto-token",
  name: "giulietto-name",
  room: "giulietto-room",
  avatar: "giulietto-avatar",
};
const NONE = "-";

function read(key: keyof typeof KEYS) {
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

export function restore() {
  const saved = read("token");
  const token = /^[0-9a-f-]{36,80}$/i.test(saved)
    ? saved
    : Array.from(getRandomValues(new Uint8Array(32)), (byte) =>
        byte.toString(16).padStart(2, "0"),
      ).join("");
  if (token !== saved) remember("token", token);
  const avatar = read("avatar");
  return {
    token,
    name: read("name").trim().slice(0, 20),
    room: read("room"),
    avatar: isAvatar(avatar) ? (avatar as AvatarId) : null,
  };
}
