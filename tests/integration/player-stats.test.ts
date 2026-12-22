import { SELF, env } from "cloudflare:test";
import { expect, test } from "vitest";
import { api, guest } from "./helpers";
import { gameFixture } from "../unit/helpers";
import type { Game } from "../../src/shared/game";
import { historyStatements } from "../../src/server/match-history";
import type { StatsResponse } from "../../src/shared/player-stats";
import { eventStatements, type GameEvent } from "../../src/server/game-events";
import { playerStats } from "../../src/server/player-stats";

const db = env.DB;
const migration = (name: string) =>
  env.TEST_MIGRATIONS.find((entry) => entry.name === name)!.queries;

test.each([false, true])(
  "records bot participation from identity, not display names (%s)",
  async (bot) => {
    const game = gameFixture();
    game.players[1].name = "Tutorial";
    game.players[1].bot = bot;
    await db.batch(eventStatements(db, game, []));
    expect(
      await db.prepare("SELECT has_bots FROM matches WHERE id=?").bind(game.matchId!).first(),
    ).toEqual({ has_bots: Number(bot) });
    game.phase = "finished";
    game.finishedAt = 200;
    game.winner = "p0";
    game.revision++;
    await db.batch(historyStatements(db, game, 0));
    await db.batch(historyStatements(db, game, 0));
    expect((await playerStats(db, "p0")).player).toMatchObject({
      matches: bot ? 0 : 1,
      wins: bot ? 0 : 1,
      xp: bot ? 0 : 30,
    });
    expect((await playerStats(db, "p0")).leaders).toHaveLength(bot ? 0 : 3);
    expect(
      await db.prepare("SELECT has_bots FROM matches WHERE id=?").bind(game.matchId!).first(),
    ).toEqual({ has_bots: Number(bot) });
  },
);

test("stats use finalized history once, preserve identity, and rank players by wins", async () => {
  const host = guest(1);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(host.token));
  const id = Array.from(new Uint8Array(digest), (n) => n.toString(16).padStart(2, "0")).join("");
  const read = async (token = host.token) => {
    const response = await SELF.fetch("http://game.test/api/stats", {
      headers: { "x-player-token": token },
    });
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    return (await response.json()) as StatsResponse;
  };
  expect(await read()).toMatchObject({
    player: { matches: 0, wins: 0, level: 1, xp: 0 },
    place: null,
    leaders: [],
  });
  const game = gameFixture();
  game.players[0].id = id;
  const hostPlayer = game.players[0];
  const deliver = () => db.batch(historyStatements(db, game, 0));
  await deliver();
  expect((await read()).player.matches).toBe(0);
  game.phase = "finished";
  game.finishedAt = 200;
  game.winner = id;
  game.revision++;
  await deliver();
  await deliver();
  expect((await read()).player).toEqual({
    matches: 1,
    wins: 1,
    secondPlaces: 0,
    xp: 30,
    level: 1,
    acesOfCoinsPlayed: null,
    averagePrediction: null,
    averageDecisionMs: null,
  });
  for (let i = 0; i < 4; i++) {
    game.matchId = `next-${i}`;
    game.players = game.players.filter((p) => p.id !== id);
    game.winner = game.players[i % 2].id;
    await deliver();
  }
  const opponents = [...game.players];
  for (const opponent of opponents) {
    game.matchId = `host-wins-${opponent.id}`;
    game.players = [hostPlayer, opponent];
    game.winner = id;
    await deliver();
  }
  const result = await read();
  expect(result.leaders[0]).toMatchObject({ wins: 3, xp: 90, you: true });
  expect(result.leaders.find((p) => p.you)).toMatchObject({ name: "bot_1", matches: 3 });
  expect(result.place).toBe(1);
  expect((await read(guest(4).token)).player.matches).toBe(0);
  expect(JSON.stringify(result)).not.toContain(id);
  expect(JSON.stringify(result)).not.toContain(host.token);
});

test("decision stats combine completed-match samples, omit missing timing, and survive replay", async () => {
  const read = async () => (await playerStats(db, "p0")).player;
  const make = (matchId: string, status: "completed" | "active" = "completed") => {
    const game = gameFixture();
    game.matchId = matchId;
    game.revision = 10;
    if (status !== "active") {
      game.phase = "finished";
      game.finishedAt = 200;
      game.winner = "p0";
    }
    return game;
  };
  const deliver = async (
    game: ReturnType<typeof make>,
    moves: { type: string; payload: object; source?: GameEvent["source"] }[],
  ) => {
    const events: GameEvent[] = moves.map((move, i) => ({
      sequence: i + 1,
      match_id: game.matchId!,
      revision: game.revision,
      round: 1,
      type: move.type,
      player_id: "p0",
      source: move.source ?? "player",
      command_id: `command-${i}`,
      occurred_at: 200,
      payload: JSON.stringify(move.payload),
    }));
    await db.batch([
      ...eventStatements(db, game, events),
      ...historyStatements(db, game, events.length),
    ]);
  };
  const first = make("timed-1");
  const moves = [
    { type: "bid", payload: { bid: 2, elapsedMs: 1000 } },
    { type: "play", payload: { card: 31, elapsedMs: 3000 } },
    { type: "play", payload: { card: 1, elapsedMs: 0 } },
    { type: "play", payload: { card: 31, elapsedMs: 40000 }, source: "timeout" as const },
    { type: "bid", payload: { bid: 0, elapsedMs: 40000 }, source: "timeout" as const },
  ];
  await deliver(first, moves);
  await deliver(make("timed-2"), [{ type: "bid", payload: { bid: 4, elapsedMs: 5000 } }]);
  const older = make("older");
  await deliver(older, [
    { type: "bid", payload: { bid: 0 } },
    { type: "play", payload: { card: 31 } },
  ]);
  await db
    .prepare(
      "UPDATE match_results SET aces_of_coins_played=NULL, prediction_total=NULL, prediction_count=NULL WHERE match_id='older'",
    )
    .run();
  await db.prepare(migration("0007_player_decision_stats.sql").at(-1)!).run();
  const expected = {
    matches: 3,
    wins: 3,
    xp: 90,
    acesOfCoinsPlayed: 3,
    averagePrediction: 1.5,
    averageDecisionMs: 2250,
  };
  expect(await read()).toMatchObject(expected);
  const stored = await db
    .prepare(
      "SELECT play_time_ms, timed_plays, prediction_time_ms, timed_predictions FROM match_results WHERE match_id=? AND player_id='p0'",
    )
    .bind(first.matchId!)
    .first();
  expect(stored).toEqual({
    play_time_ms: 3000,
    timed_plays: 2,
    prediction_time_ms: 1000,
    timed_predictions: 1,
  });
  const botGame = make("with-bots");
  botGame.players[1].bot = true;
  await deliver(botGame, moves);
  await deliver(botGame, moves);
  expect(await read()).toMatchObject(expected);
  expect((await playerStats(db, "p1")).player.matches).toBe(3);
  await deliver(make("active", "active"), moves);
  expect(await read()).toMatchObject(expected);
  await deliver(first, moves);
  first.revision--;
  await db.batch(historyStatements(db, first, 0));
  expect(await read()).toMatchObject(expected);
  expect((await playerStats(db, "unknown")).player).toMatchObject({
    acesOfCoinsPlayed: 0,
    averagePrediction: null,
    averageDecisionMs: null,
  });
});

test("stats API requires a guest token and rejects writes and foreign origins", async () => {
  for (const [init, status] of [
    [{}, 400],
    [{ method: "POST" }, 405],
    [{ headers: { Origin: "https://foreign.test" } }, 403],
  ] as const) {
    expect((await SELF.fetch("http://game.test/api/stats", init)).status).toBe(status);
  }
});

test("profile edits persist, reach tables, and survive older match history", async () => {
  const host = guest(1);
  const save = (value: unknown) =>
    SELF.fetch("http://game.test/api/profile", {
      method: "POST",
      headers: { "x-player-token": host.token },
      body: JSON.stringify(value),
    });
  for (const value of [
    null,
    { name: "", avatar: "king-cups" },
    { name: "x".repeat(21), avatar: "king-cups" },
    { name: "bot_1", avatar: "../../secret" },
  ])
    expect((await save(value)).status).toBe(400);
  const profile = { name: "bot_1", avatar: "queen-coins" };
  expect(await (await save(profile)).json()).toEqual(profile);
  const created = await api.state(host, { action: "create", name: "stale cookie" });
  expect(created.players[0]).toMatchObject({ name: "bot_1", avatar: "queen-coins" });
  const renamed = { name: "bot_2", avatar: "knight-swords" };
  expect((await save(renamed)).status).toBe(200);
  const old = gameFixture();
  old.players[0].id = created.you;
  await db.batch(historyStatements(db, old, 0));
  const read = await SELF.fetch("http://game.test/api/stats", {
    headers: { "x-player-token": host.token },
  });
  expect(await read.json()).toMatchObject({ profile: renamed });
  const rejoined = await api.state(host, {
    action: "join",
    code: created.code,
    name: "stale cookie",
  });
  expect(rejoined.players[0]).toMatchObject(renamed);
  await api.state(host, { action: "rename", code: created.code, name: "bot_1" });
  const updated = await SELF.fetch("http://game.test/api/stats", {
    headers: { "x-player-token": host.token },
  });
  expect(await updated.json()).toMatchObject({
    profile: { name: "bot_1", avatar: "knight-swords" },
  });
});

test("aggregate migration preserves historical samples and retries count each completed match once", async () => {
  const games = ["completed", "completed", "active"].map((status, i) => {
    const game = gameFixture();
    game.matchId = `backfill-${i}`;
    game.revision = 10;
    if (status !== "active") {
      game.phase = "finished";
      game.finishedAt = 200;
      game.winner = `p${i}`;
    }
    return game;
  });
  for (const game of games) await db.batch(historyStatements(db, game, 0));
  await db
    .prepare(`UPDATE match_results SET aces_of_coins_played=2,
    prediction_total=6,prediction_count=3,play_time_ms=4000,timed_plays=2,
    prediction_time_ms=2000,timed_predictions=1
    WHERE match_id='backfill-0' AND player_id='p0'`)
    .run();
  await db.batch([
    db.prepare("DROP TRIGGER count_second_places"),
    db.prepare("DROP TABLE player_stats"),
    db.prepare("ALTER TABLE matches DROP COLUMN stats_counted"),
  ]);
  await db.batch(
    [...migration("0008_player_stats.sql"), ...migration("0011_player_second_places.sql")].map(
      (sql) => db.prepare(sql),
    ),
  );
  const read = async () => (await playerStats(db, "p0")).player;
  const expected = {
    matches: 2,
    wins: 1,
    secondPlaces: 0,
    xp: 40,
    level: 1,
    acesOfCoinsPlayed: 2,
    averagePrediction: 2,
    averageDecisionMs: 2000,
  };
  expect(await read()).toEqual(expected);
  for (const game of games) await db.batch(historyStatements(db, game, 0));
  expect(await read()).toEqual(expected);

  const next = structuredClone(games[0]);
  next.matchId = "atomic-finalization";
  await expect(
    db.batch([
      ...historyStatements(db, next, 0),
      db.prepare("INSERT INTO player_stats(player_id) VALUES('p0')"),
    ]),
  ).rejects.toThrow();
  expect(await read()).toEqual(expected);
  expect(
    await db.prepare("SELECT id FROM matches WHERE id=?").bind(next.matchId).first(),
  ).toBeNull();
  await Promise.all([
    db.batch(historyStatements(db, next, 0)),
    db.batch(historyStatements(db, next, 0)),
  ]);
  expect(await read()).toEqual({ ...expected, matches: 3, wins: 2, xp: 70 });
  const plan = await db
    .prepare(`EXPLAIN QUERY PLAN SELECT p.id FROM player_stats s
    JOIN players p ON p.id=s.player_id
    ORDER BY s.wins DESC,s.xp DESC,s.player_id ASC LIMIT 20`)
    .all<{ detail: string }>();
  expect(plan.results.some((row) => row.detail.includes("player_stats_ranking"))).toBe(true);
  expect(plan.results.some((row) => row.detail.includes("TEMP B-TREE"))).toBe(false);
});

test("bot exclusion migration rebuilds every total from human-only matches", async () => {
  for (const [matchId, bot] of [
    ["human-only", false],
    ["with-bot", true],
  ] as const) {
    const game = gameFixture();
    game.matchId = matchId;
    game.players[1].bot = bot;
    if (bot) game.players[2].id = "bot-only-opponent";
    game.phase = "finished";
    game.finishedAt = 200;
    game.winner = "p0";
    await db.batch(historyStatements(db, game, 0));
    await db
      .prepare(`UPDATE match_results SET aces_of_coins_played=?,
      prediction_total=?,prediction_count=2,play_time_ms=?,timed_plays=2,
      prediction_time_ms=?,timed_predictions=1 WHERE match_id=?`)
      .bind(bot ? 10 : 1, bot ? 20 : 4, bot ? 40000 : 4000, bot ? 20000 : 2000, matchId)
      .run();
  }
  await db.prepare("DELETE FROM player_stats").run();
  await db.prepare(migration("0008_player_stats.sql")[3]).run();
  expect((await playerStats(db, "p0")).player).toMatchObject({ matches: 2, xp: 60 });
  await db.batch(migration("0010_exclude_bot_match_stats.sql").map((sql) => db.prepare(sql)));
  expect((await playerStats(db, "p0")).player).toEqual({
    matches: 1,
    wins: 1,
    secondPlaces: 0,
    xp: 30,
    level: 1,
    acesOfCoinsPlayed: 1,
    averagePrediction: 2,
    averageDecisionMs: 2000,
  });
  expect((await playerStats(db, "bot-only-opponent")).player).toMatchObject({
    matches: 0,
    wins: 0,
    xp: 0,
    acesOfCoinsPlayed: 0,
    averagePrediction: null,
    averageDecisionMs: null,
  });
  expect((await playerStats(db, "p0")).leaders).toHaveLength(3);
});

test("finalization counts every runner-up once and the migration rebuilds them from dealt rounds", async () => {
  const finish = (matchId: string, rounds: Record<string, number>, bot = false) => {
    const game = gameFixture([[1], [2], [3], [4]]);
    game.matchId = matchId;
    game.players[3].bot = bot;
    for (const player of game.players) player.eliminatedRound = rounds[player.id];
    game.phase = "finished";
    game.finishedAt = 200;
    game.winner = "p0";
    game.revision++;
    return game;
  };
  const dealt = (game: Game) => {
    const last = Math.max(...game.players.map((player) => player.eliminatedRound ?? 0));
    const events: GameEvent[] = Array.from({ length: last }, (_, i) => ({
      sequence: i + 1,
      match_id: game.matchId!,
      revision: game.revision,
      round: i + 1,
      type: "round_dealt",
      player_id: null,
      source: "system",
      command_id: null,
      occurred_at: 200,
      payload: JSON.stringify({
        order: game.players
          .filter((player) => player.id === game.winner || player.eliminatedRound! > i)
          .map((player) => player.id),
      }),
    }));
    return eventStatements(db, game, events);
  };
  const games = [
    finish("tied-seconds", { p1: 3, p2: 3, p3: 1 }),
    finish("single-second", { p1: 2, p2: 1, p3: 4 }),
    finish("with-bot", { p1: 1, p2: 4, p3: 2 }, true),
  ];
  for (const game of games) {
    await db.batch([...dealt(game), ...historyStatements(db, game, 0)]);
    await db.batch(historyStatements(db, game, 0));
  }
  const seconds = async () =>
    (
      await db
        .prepare("SELECT player_id, second_places FROM player_stats ORDER BY player_id")
        .all<{ player_id: string; second_places: number }>()
    ).results.map((row) => row.second_places);
  expect(await seconds()).toEqual([0, 1, 1, 1]);
  await db.batch([
    db.prepare("DROP TRIGGER count_second_places"),
    db.prepare("ALTER TABLE player_stats DROP COLUMN second_places"),
  ]);
  await db.batch(migration("0011_player_second_places.sql").map((sql) => db.prepare(sql)));
  expect(await seconds()).toEqual([0, 1, 1, 1]);
  expect((await playerStats(db, "p0")).leaders).toContainEqual(
    expect.objectContaining({ name: "bot_2", secondPlaces: 1 }),
  );
});

test("forfeiture persists during play and counts once as a loss when the match finishes", async () => {
  const game = gameFixture();
  game.players[0].forfeited = true;
  game.players[0].lives = 0;
  await db.batch(historyStatements(db, game, 0));
  expect(
    await db.prepare("SELECT outcome,finalized_at FROM match_results WHERE player_id='p0'").first(),
  ).toEqual({ outcome: "forfeited", finalized_at: null });
  expect((await playerStats(db, "p0")).player.matches).toBe(0);
  game.phase = "finished";
  game.winner = "p1";
  game.finishedAt = 200;
  game.revision++;
  await db.batch(historyStatements(db, game, 0));
  await db.batch(historyStatements(db, game, 0));
  expect(
    await db.prepare("SELECT outcome,finalized_at FROM match_results WHERE player_id='p0'").first(),
  ).toEqual({ outcome: "forfeited", finalized_at: 200 });
  expect((await playerStats(db, "p0")).player).toMatchObject({ matches: 1, wins: 0 });
});

test("a player below the listed twenty still gets their place, with ties broken like the list", async () => {
  for (let index = 0; index < 23; index++) {
    const id = `p${String(index).padStart(2, "0")}`;
    await db.batch([
      db
        .prepare("INSERT INTO players(id,display_name,created_at,last_seen_at) VALUES(?,?,0,0)")
        .bind(id, id),
      db
        .prepare("INSERT INTO player_stats(player_id,matches,wins) VALUES(?,?,?)")
        .bind(id, 5, index < 20 ? 2 : 1),
    ]);
  }
  expect((await playerStats(db, "p19")).leaders.findIndex((leader) => leader.you)).toBe(19);
  expect((await playerStats(db, "p19")).place).toBe(20);
  const below = await playerStats(db, "p22");
  expect(below.place).toBe(23);
  expect(below.leaders).toHaveLength(20);
  expect(below.leaders.some((leader) => leader.you)).toBe(false);
});
