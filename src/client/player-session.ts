import type { ErrorCode } from "../shared/game-error";

const tokenKey = "giulietto-token";
const nameKey = "giulietto-name";
const loginKey = "giulietto-login";
const maxAge = 60 * 60 * 24 * 365;

export const cookieError: ErrorCode = "cookies";

function readCookie(key: string) {
  const value = document.cookie
    .split(";")
    .map((cookie) => cookie.trim())
    .find((cookie) => cookie.startsWith(`${key}=`))
    ?.slice(key.length + 1);
  try {
    return value === undefined ? undefined : decodeURIComponent(value);
  } catch {
    return undefined;
  }
}

function writeCookie(key: string, value: string) {
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${key}=${encodeURIComponent(value)}; Max-Age=${maxAge}; Path=/; SameSite=Lax${secure}`;
  if (readCookie(key) !== value) throw new Error(cookieError);
}

export function readStored(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function storeRoom(code: string | null) {
  try {
    if (code) localStorage.setItem("giulietto-room", code);
    else localStorage.removeItem("giulietto-room");
  } catch {}
}

function newToken() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
}

export function switchPlayer(token: string, page: string) {
  writeCookie(tokenKey, token);
  savePlayerName("");
  storeRoom(null);
  location.replace(page);
}

export function isLoggedIn() {
  return !!readCookie(loginKey);
}

export function saveLogin(loggedIn: boolean) {
  writeCookie(loginKey, loggedIn ? "1" : "");
}

export function logOut() {
  saveLogin(false);
  switchPlayer(newToken(), "/");
}

export function restorePlayer() {
  const savedToken = readCookie(tokenKey);
  const token = savedToken && /^[0-9a-f-]{36,129}$/i.test(savedToken) ? savedToken : newToken();
  const name = (readCookie(nameKey) ?? "").trim().slice(0, 20);
  writeCookie(tokenKey, token);
  savePlayerName(name);
  return { token, name };
}

export function savePlayerName(name: string) {
  writeCookie(nameKey, new TextDecoder().decode(new TextEncoder().encode(name)));
}

export function restoreSession() {
  try {
    const player = restorePlayer();
    const code = new URLSearchParams(location.search).get("table")?.toUpperCase() || "";
    const joinCode = code || readStored("giulietto-room");
    return {
      ...player,
      name: player.name || (joinCode ? "Guest" : ""),
      code,
      joinCode,
      error: "",
    };
  } catch {
    return { token: "", name: "", code: "", joinCode: null, error: cookieError };
  }
}
