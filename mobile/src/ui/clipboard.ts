import * as Clipboard from "expo-clipboard";
import { requireOptionalNativeModule } from "expo";
import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { INVITE_URL } from "../config";
import { inviteCode } from "../session/invite";

const detector = requireOptionalNativeModule<{ hasLinkAsync(): Promise<boolean> }>("LinkDetector");
let spent = false;

AppState.addEventListener("change", (state) => {
  if (state === "background") spent = false;
});

export function copyInvite(code: string) {
  spent = true;
  return Clipboard.setStringAsync(`${INVITE_URL}${code}`);
}

export async function pasteInvite() {
  spent = true;
  return inviteCode(await Clipboard.getStringAsync());
}

export function useCopiedLink() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let live = true;
    const check = async () => {
      const found = await (detector ? detector.hasLinkAsync() : Clipboard.hasStringAsync());
      if (live) setReady(found && !spent);
    };
    void check();
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "active") void check();
    });
    return () => {
      live = false;
      listener.remove();
    };
  }, []);
  return [ready, () => setReady(false)] as const;
}
