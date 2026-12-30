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
  loggedIn: identity.loggedIn,
  login: (loggedIn) => remember("login", loggedIn ? "yes" : ""),
});

export async function logIn(proof: string) {
  const next = await stats.logIn(proof, session.getState().name || "Guest");
  if (next) switchPlayer(next, true);
  await stats.load();
}

export async function deleteData() {
  await stats.remove();
  logOut();
}

function switchPlayer(next: string, loggedIn: boolean) {
  stats.clear(loggedIn);
  token = next;
  remember("token", next);
  remember("room", "");
  session.rename("");
}

export function logOut() {
  switchPlayer(newToken(), false);
  void stats.load();
}

export function useSession() {
  return useSyncExternalStore(session.subscribe, session.getState);
}

export function useStats() {
  return useSyncExternalStore(stats.subscribe, stats.getState);
}
