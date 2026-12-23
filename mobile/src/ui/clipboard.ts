import * as Clipboard from "expo-clipboard";
import { requireOptionalNativeModule } from "expo";
import { useEffect, useState } from "react";
import { AppState, Share } from "react-native";
import { INVITE_URL } from "../config";
import { inviteCode } from "../session/invite";
import { t } from "../strings";

const detector = requireOptionalNativeModule<{ hasLinkAsync(): Promise<boolean> }>("LinkDetector");
let spent = false;

AppState.addEventListener("change", (state) => {
  if (state === "background") spent = false;
});

export async function shareInvite(code: string) {
  spent = true;
  await Share.share({ message: t.lobby.share(`${INVITE_URL}${code}`) }).catch(() => {});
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
