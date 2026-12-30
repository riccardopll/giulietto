import { createClerkClient, verifyToken } from "@clerk/backend";
import { GameError } from "../shared/game-error";
import type { Env } from "./env";
import { deletePlayer } from "./player-deletion";
import { ensureProfile } from "./player-profile";

const TOTALS = [
  "matches",
  "wins",
  "second_places",
  "aces_of_coins_played",
  "prediction_total",
  "prediction_count",
  "play_time_ms",
  "timed_plays",
  "prediction_time_ms",
  "timed_predictions",
];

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
  if (!owner) {
    await db.prepare("UPDATE players SET account=? WHERE id=?").bind(account, player).run();
    return;
  }
  const added = TOTALS.map(
    (total) =>
      `${total}=COALESCE(player_stats.${total}+excluded.${total},player_stats.${total},excluded.${total})`,
  );
  await db.batch([
    db
      .prepare(`INSERT INTO player_stats(player_id,${TOTALS})
        SELECT ?,${TOTALS} FROM player_stats WHERE player_id=?
        ON CONFLICT(player_id) DO UPDATE SET ${added}`)
      .bind(owner, player),
    db.prepare("DELETE FROM player_stats WHERE player_id=?").bind(player),
    db.prepare("UPDATE players SET owner=? WHERE id=?").bind(owner, player),
  ]);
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
