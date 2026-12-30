import { GameError } from "../shared/game-error";
import { clerkKeys, type Provider } from "../shared/login";
import { saveLogin, switchPlayer } from "./player-session";

const RETURN = "/?page=login";
const PROFILE = "/?page=profile";
const STAY = async () => {};

async function load() {
  const { Clerk } = await import("@clerk/clerk-js");
  const clerk = new Clerk(import.meta.env.DEV ? clerkKeys.test : clerkKeys.live);
  await clerk.load();
  return clerk;
}

export async function startLogin(provider: Provider) {
  try {
    const clerk = await load();
    if (clerk.session) await clerk.signOut(STAY);
    await clerk.client!.signIn.authenticateWithRedirect({
      strategy: `oauth_${provider}`,
      redirectUrl: RETURN,
      redirectUrlComplete: RETURN,
    });
  } catch (error) {
    console.error(error);
    throw new GameError("loginFailed");
  }
}

export async function finishLogin(token: string, name: string) {
  try {
    const clerk = await load();
    const refused = clerk.client?.signIn.firstFactorVerification.error;
    if (refused?.code === "oauth_access_denied") return false;
    if (!clerk.session) await clerk.handleRedirectCallback({}, STAY);
    const proof = await clerk.session?.getToken();
    if (!proof) throw new Error("No session");
    const response = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-player-token": token },
      body: JSON.stringify({ token: proof, name: name || "Guest" }),
    });
    if (!response.ok) throw new Error(`Login answered ${response.status}`);
    const next = ((await response.json()) as { token: string | null }).token;
    await clerk.signOut(STAY);
    saveLogin(true);
    if (next) switchPlayer(next, PROFILE);
    else location.replace(PROFILE);
    return true;
  } catch (error) {
    console.error(error);
    throw new GameError("loginFailed");
  }
}
