import { SELF, env } from "cloudflare:test";
import { expect, test } from "vitest";
import type { StatsResponse } from "../../src/shared/player-stats";
import { gameFixture } from "../unit/helpers";
import { eventStatements, type GameEvent } from "../../src/server/game-events";
import { deletePlayer } from "../../src/server/player-deletion";
import { historyStatements } from "../../src/server/match-history";
import { api, guest, origin } from "./helpers";

const db = env.DB;
const headers = (token: string) => ({ "x-player-token": token, Origin: origin });

async function stats(token: string) {
  const response = await SELF.fetch(`${origin}/api/stats`, { headers: headers(token) });
  return (await response.json()) as StatsResponse;
}

async function remove(token: string) {
  const response = await SELF.fetch(`${origin}/api/profile`, {
    method: "DELETE",
    headers: headers(token),
  });
  expect(response.status).toBe(204);
}

const record = (matchId: string) =>
  db
    .prepare("SELECT payload FROM match_events WHERE match_id=? ORDER BY sequence")
    .bind(matchId)
    .all<{ payload: string }>()
    .then(({ results }) => results.map((event) => JSON.parse(event.payload) as unknown));

async function stored(name: string) {
  const [players, results, events] = await db.batch<{ n: number }>([
    db.prepare("SELECT COUNT(*) AS n FROM players WHERE display_name=?").bind(name),
    db.prepare("SELECT COUNT(*) AS n FROM match_results WHERE display_name=?").bind(name),
    db.prepare("SELECT COUNT(*) AS n FROM match_events WHERE instr(payload,?)>0").bind(name),
  ]);
  return [players, results, events].map(({ results: [row] }) => row.n);
}

test("deleting a player removes their name and stats and keeps the match for the others", async () => {
  const [host, other, third] = [guest(1), guest(2), guest(3)];
  const { code } = await api.state(host, { action: "create" });
  await api.state(other, { action: "join", code });
  await api.state(third, { action: "join", code });
  const { matchId } = await api.state(host, { action: "start", code });
  const status = () =>
    db.prepare("SELECT status FROM matches WHERE id=?").bind(matchId!).first("status");
  await expect.poll(status).toBe("active");
  await api.post(other, { action: "leave", code });

  await remove(other.token);
  expect((await stats(other.token)).profile.name).toBe(other.name);

  await api.post(third, { action: "leave", code });
  await expect.poll(status).toBe("completed");
  await expect.poll(() => stored(other.name)).toEqual([0, 0, 0]);
  expect(await stored("Deleted player")).toEqual([1, 1, 1]);
  expect(await stored(host.name)).toEqual([1, 1, 1]);
  const { leaders } = await stats(host.token);
  expect(leaders.map((leader) => leader.name).sort()).toEqual([host.name, third.name]);

  await remove(host.token);
  expect(await stored(host.name)).toEqual([0, 0, 0]);
  expect(await stats(host.token)).toMatchObject({ player: { matches: 0 }, place: null });
  expect((await stats(third.token)).leaders.map((leader) => leader.name)).toEqual([third.name]);
});

test("deleting a player changes nothing in the match record except their name", async () => {
  const game = gameFixture();
  const [first, second] = game.players;
  Object.assign(game, { phase: "finished", finishedAt: 200, winner: first.id });
  const dealt = {
    count: 1,
    order: [first.id, second.id],
    players: [
      { id: first.id, name: first.name, bot: false, hand: [31, 2], lives: 3 },
      { id: second.id, name: second.name, bot: true, hand: [], lives: 1 },
    ],
  };
  const scored = {
    results: [
      { id: first.id, name: first.name, bid: 1, taken: 1, lost: 0, lives: 3 },
      { id: second.id, name: second.name, bid: 1, taken: 0, lost: 1, lives: 0 },
    ],
    tie: false,
    players: [{ id: first.id, lives: 3 }],
  };
  const events = Object.entries({ round_dealt: dealt, round_scored: scored }).map(
    ([type, payload], index): GameEvent => ({
      sequence: index + 1,
      match_id: game.matchId!,
      revision: game.revision,
      round: 1,
      type,
      player_id: null,
      source: "system",
      command_id: null,
      occurred_at: 200,
      payload: JSON.stringify(payload),
    }),
  );
  await db.batch([
    ...eventStatements(db, game, events),
    ...historyStatements(db, game, events.length),
  ]);
  expect(await record(game.matchId!)).toEqual([dealt, scored]);

  await deletePlayer(db, first.id);
  dealt.players[0].name = scored.results[0].name = "Deleted player";
  expect(await record(game.matchId!)).toEqual([dealt, scored]);
});
