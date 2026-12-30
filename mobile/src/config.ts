import { clerkKeys } from "../../src/shared/login";
import { nativeApplicationVersion, nativeBuildVersion } from "expo-application";

export const API_URL = (
  process.env.EXPO_PUBLIC_API_URL ||
  (__DEV__ ? "http://localhost:5173" : "https://giulietto.online")
).replace(/\/+$/, "");
const dev = (process.env.EXPO_PUBLIC_VARIANT || "dev") === "dev";
const build = dev ? `dev (${process.env.EXPO_PUBLIC_COMMIT || "live"})` : `(${nativeBuildVersion})`;
export const CLERK_KEY = dev ? clerkKeys.test : clerkKeys.live;
export const VERSION = `${nativeApplicationVersion} ${build}`;
export const SITE_URL = "https://giulietto.online";
export const INVITE_URL = `${SITE_URL}/?table=`;
