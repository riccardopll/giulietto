import * as Notifications from "expo-notifications";
import { useSyncExternalStore } from "react";
import { AppState, Linking, Platform } from "react-native";
import { t } from "../strings";
import { session } from "./store";

const CHANNEL = "table";

let allowed = false;
let token = "";
const listeners = new Set<() => void>();

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: false,
    shouldShowList: false,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

async function refresh(ask = false) {
  try {
    let status = await Notifications.getPermissionsAsync();
    if (ask && !status.granted && status.canAskAgain)
      status = await Notifications.requestPermissionsAsync();
    allowed = status.granted;
    for (const listener of listeners) listener();
    if (!allowed) return session.reachAt("");
    token ||= (await Notifications.getExpoPushTokenAsync()).data;
    session.reachAt(token);
  } catch (error) {
    if (__DEV__) console.warn(error);
  }
}

function invitedBy(response: Notifications.NotificationResponse | null) {
  const table = response?.notification.request.content.data?.table;
  return typeof table === "string" ? table : "";
}

export const tappedTable = () => invitedBy(Notifications.getLastNotificationResponse());

export function startNotifications() {
  const start = async () => {
    if (Platform.OS === "android")
      await Notifications.setNotificationChannelAsync(CHANNEL, {
        name: t.settings.notifications,
        importance: Notifications.AndroidImportance.HIGH,
      });
    await refresh(true);
  };
  void start();
  const tap = Notifications.addNotificationResponseReceivedListener(
    (response) => void session.open(invitedBy(response)),
  );
  const wake = AppState.addEventListener("change", (state) => {
    if (state !== "active") return;
    void Notifications.dismissAllNotificationsAsync();
    void refresh();
  });
  return () => {
    tap.remove();
    wake.remove();
  };
}

export function openNotificationSettings() {
  if (Platform.OS === "ios") void Linking.openURL("app-settings:notifications");
  else void Linking.openSettings();
}

export function useNotificationsAllowed() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    () => allowed,
  );
}
