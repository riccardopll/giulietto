import { AppState } from "react-native";
import type { Host } from "../../../src/client/game-connection";
import { API_URL } from "../config";

export const host: Host = {
  base: API_URL,
  hidden: () => AppState.currentState !== "active",
  watch(wake) {
    const subscription = AppState.addEventListener("change", wake);
    return () => subscription.remove();
  },
};
