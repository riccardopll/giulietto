import { useSyncExternalStore } from "react";
import { API_URL } from "../config";
import { currentLocale, errorMessage } from "../strings";
import { toast } from "../ui/toast";
import { host } from "./host";
import { newToken, remember, restore } from "./identity";
import { Session } from "./session";
import { Stats } from "./stats";

const identity = restore();
let token = identity.token;

function notify(id: string, error: unknown) {
  toast.show(errorMessage(error), { id });
}

export const savedRoom = identity.room;

export const session = new Session({
  token: () => token,
  locale: currentLocale,
  name: identity.name,
  room: identity.room,
  host,
  remember,
  notify,
  dismiss: toast.dismiss,
});

export const stats = new Stats({
  token: () => token,
  base: API_URL,
  notify,
  dismiss: toast.dismiss,
  profile(profile) {
    session.rename(profile.name);
  },
});

export async function logIn(proof: string) {
  await stats.logIn(proof, session.getState().name || "Guest");
  await stats.load();
}

export async function deleteData() {
  await stats.remove();
  logOut();
}

export function logOut() {
  stats.clear();
  token = newToken();
  remember("room", "");
  session.rename("");
  void stats.load();
}

export function useSession() {
  return useSyncExternalStore(session.subscribe, session.getState);
}

export function useStats() {
  return useSyncExternalStore(stats.subscribe, stats.getState);
}
