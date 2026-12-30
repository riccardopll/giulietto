import { ClerkProvider, useClerk, useSSO } from "@clerk/expo";
import * as Apple from "expo-apple-authentication";
import { randomUUID } from "expo-crypto";
import { useEffect, useEffectEvent, useRef } from "react";
import { Platform } from "react-native";
import { GameError } from "../../../src/shared/game-error";
import type { Provider } from "../../../src/shared/login";
import { CLERK_KEY } from "../config";
import { logIn } from "./store";

type LoginProps = { provider: Provider; onDone: () => void; onStop: (error?: unknown) => void };
type Clerk = ReturnType<typeof useClerk>;

const LOAD_MS = 10000;

async function appleSheet(clerk: Clerk) {
  const { identityToken } = await Apple.signInAsync({
    requestedScopes: [Apple.AppleAuthenticationScope.EMAIL],
    nonce: randomUUID(),
  });
  const { signIn, signUp } = clerk.client!;
  await signUp.create({ strategy: "oauth_token_apple", token: identityToken! });
  if (signUp.verifications.externalAccount.status !== "transferable")
    return signUp.createdSessionId;
  return (await signIn.create({ transfer: true })).createdSessionId;
}

function cancelled(error: unknown) {
  return (error as { code?: string } | null)?.code === "ERR_REQUEST_CANCELED";
}

function Flow({ provider, onDone, onStop }: LoginProps) {
  const clerk = useClerk();
  const { startSSOFlow } = useSSO();
  const started = useRef(false);
  const run = useEffectEvent(async () => {
    try {
      if (clerk.session) await clerk.signOut();
      const session =
        provider === "apple" && Platform.OS === "ios"
          ? await appleSheet(clerk)
          : (await startSSOFlow({ strategy: `oauth_${provider}` })).createdSessionId;
      if (!session) return onStop();
      await clerk.setActive({ session });
      await logIn((await clerk.session!.getToken())!);
      await clerk.signOut();
      onDone();
    } catch (error) {
      if (__DEV__) console.warn(error);
      onStop(cancelled(error) ? undefined : new GameError("loginFailed"));
    }
  });
  const fail = useEffectEvent(() => onStop(new GameError("loginFailed")));
  const { loaded } = clerk;
  useEffect(() => {
    if (!loaded) {
      const timeout = setTimeout(fail, LOAD_MS);
      return () => clearTimeout(timeout);
    }
    if (started.current) return;
    started.current = true;
    void run();
  }, [loaded]);
  return null;
}

export default function Login(props: LoginProps) {
  return (
    <ClerkProvider publishableKey={CLERK_KEY}>
      <Flow {...props} />
    </ClerkProvider>
  );
}
