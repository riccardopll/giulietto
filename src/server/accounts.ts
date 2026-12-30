import { createClerkClient, verifyToken } from "@clerk/backend";
import { GameError } from "../shared/game-error";
import type { Env } from "./env";
import { deletePlayer } from "./player-deletion";
import { ensureProfile } from "./player-profile";

export async function playerOf(db: D1Database, device: string) {
  const owner = await db
    .prepare("SELECT owner FROM players WHERE id=?")
    .bind(device)
    .first<string>("owner");
  return owner ?? device;
}

const accountOf = (db: D1Database, player: string) =>
  db.prepare("SELECT account FROM players WHERE id=?").bind(player).first<string>("account");

async function link(db: D1Database, player: string, account: string) {
  const owner = await db
    .prepare("SELECT id FROM players WHERE account=?")
    .bind(account)
    .first<string>("id");
  if (owner === player) return;
  if (await accountOf(db, player)) throw new GameError("invalidRequest");
  const [column, value] = owner ? ["owner", owner] : ["account", account];
  await db.prepare(`UPDATE players SET ${column}=? WHERE id=?`).bind(value, player).run();
}

export async function logIn(env: Env, player: string, value: unknown) {
  const { token, name } = (value ?? {}) as Record<string, unknown>;
  if (typeof token !== "string") throw new GameError("invalidRequest");
  const { sub } = await verifyToken(token, { secretKey: env.CLERK_SECRET_KEY }).catch((error) => {
    console.error("Login rejected", error);
    throw new GameError("loginFailed");
  });
  await ensureProfile(env.DB, player, name);
  await link(env.DB, player, sub);
}

export async function forget(env: Env, player: string) {
  const account = await accountOf(env.DB, player);
  if (account)
    await createClerkClient({ secretKey: env.CLERK_SECRET_KEY })
      .users.deleteUser(account)
      .catch((error: { status?: number }) => {
        if (error.status !== 404) throw error;
      });
  await deletePlayer(env.DB, player);
}
