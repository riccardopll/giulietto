import { createClerkClient, verifyToken } from "@clerk/backend";
import { GameError } from "../shared/game-error";
import type { Env } from "./env";
import { deletePlayer } from "./player-deletion";
import { ensureProfile } from "./player-profile";

const HMAC = { name: "HMAC", hash: "SHA-256" };
const encoder = new TextEncoder();

const hex = (buffer: ArrayBuffer) =>
  Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, "0")).join("");

const bytes = (text: string) => Uint8Array.from(text.match(/../g)!, (pair) => parseInt(pair, 16));

const signingKey = (env: Env) =>
  crypto.subtle.importKey("raw", encoder.encode(env.CLERK_SECRET_KEY), HMAC, false, [
    "sign",
    "verify",
  ]);

async function accountToken(env: Env, player: string) {
  const signature = await crypto.subtle.sign(HMAC, await signingKey(env), encoder.encode(player));
  return `${player}-${hex(signature)}`;
}

export async function playerOf(env: Env, token: string) {
  const [, player, signature] = /^([0-9a-f]{64})-([0-9a-f]{64})$/.exec(token) ?? [];
  if (
    player &&
    (await crypto.subtle.verify(
      HMAC,
      await signingKey(env),
      bytes(signature),
      encoder.encode(player),
    ))
  )
    return player;
  return hex(await crypto.subtle.digest("SHA-256", encoder.encode(token)));
}

export async function logIn(env: Env, player: string, value: unknown) {
  const { token, name } = (value ?? {}) as Record<string, unknown>;
  if (typeof token !== "string") throw new GameError("invalidRequest");
  const { sub } = await verifyToken(token, { secretKey: env.CLERK_SECRET_KEY }).catch((error) => {
    console.error("Login rejected", error);
    throw new GameError("loginFailed");
  });
  const linked = await env.DB.prepare("SELECT id FROM players WHERE account=?")
    .bind(sub)
    .first<string>("id");
  if (linked) return linked === player ? null : accountToken(env, linked);
  await ensureProfile(env.DB, player, name);
  const { meta } = await env.DB.prepare(
    "UPDATE players SET account=? WHERE id=? AND account IS NULL",
  )
    .bind(sub, player)
    .run();
  if (!meta.changes) throw new GameError("invalidRequest");
  return null;
}

export async function forget(env: Env, player: string) {
  const account = await env.DB.prepare("SELECT account FROM players WHERE id=?")
    .bind(player)
    .first<string>("account");
  if (account)
    await createClerkClient({ secretKey: env.CLERK_SECRET_KEY })
      .users.deleteUser(account)
      .catch((error: { status?: number }) => {
        if (error.status !== 404) throw error;
      });
  await deletePlayer(env.DB, player);
}
