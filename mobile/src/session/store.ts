import { useSyncExternalStore } from "react";
import { API_URL } from "../config";
import { errorMessage, t } from "../strings";
import { toast } from "../ui/toast";
import { host } from "./host";
import { remember, restore } from "./identity";
import { Session } from "./session";
import { Stats } from "./stats";

const identity = restore();

function notify(id: string, error: unknown, retry?: () => void) {
  toast.show(errorMessage(error), {
    id,
    action: retry && { label: t.retry, onPress: retry },
  });
}

export const savedAvatar = identity.avatar;
export const savedRoom = identity.room;

export const session = new Session({
  token: identity.token,
  name: identity.name,
  room: identity.room,
  host,
  remember,
  notify,
  dismiss: toast.dismiss,
});

export const stats = new Stats({
  token: identity.token,
  base: API_URL,
  notify,
  dismiss: toast.dismiss,
  profile(profile) {
    session.rename(profile.name);
    remember("avatar", profile.avatar);
  },
});

export function useSession() {
  return useSyncExternalStore(session.subscribe, session.getState);
}

export function useStats() {
  return useSyncExternalStore(stats.subscribe, stats.getState);
}
