import { SELF, env } from "cloudflare:test";
import { expect, test } from "vitest";
import type { StatsResponse } from "../../src/shared/player-stats";
import { eventStatements, type GameEvent } from "../../src/server/game-events";
import { historyStatements } from "../../src/server/match-history";
import { gameFixture } from "../unit/helpers";
import { guest, origin } from "./helpers";

type Guest = ReturnType<typeof guest>;

const RSA = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" };
const encode = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");

async function proof(account: string, seconds = 60) {
  const now = Math.floor(Date.now() / 1000);
  const part = (value: object) => encode(new TextEncoder().encode(JSON.stringify(value)));
  const body = `${part({ alg: "RS256", kid: "test", typ: "JWT", cat: "cl_B7d4PD111AAA" })}.${part({
    sub: account,
    sid: "session",
    iss: "https://clerk.giulietto.online",
    iat: now - 60,
    nbf: now - 60,
    exp: now + seconds,
  })}`;
  const key = await crypto.subtle.importKey("jwk", JSON.parse(env.TEST_LOGIN_KEY), RSA, false, [
    "sign",
  ]);
  const signature = await crypto.subtle.sign(RSA, key, new TextEncoder().encode(body));
  return `${body}.${encode(new Uint8Array(signature))}`;
}

const call = (player: Guest, path: string, method = "GET", body?: object) =>
  SELF.fetch(`${origin}/api/${path}`, {
    method,
    headers: { "x-player-token": player.token },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

async function logIn(player: Guest, account: string) {
  const token = await proof(account);
  expect((await call(player, "login", "POST", { token, name: player.name })).status).toBe(204);
}

const stats = async (player: Guest) =>
  (await (await call(player, "stats")).json()) as StatsResponse;

const idOf = async (player: Guest) =>
  Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(player.token))),
    (byte) => byte.toString(16).padStart(2, "0"),
  ).join("");

async function finish(matchId: string, winner: Guest, loser: Guest) {
  const [first, second] = [await idOf(winner), await idOf(loser)];
  const game = gameFixture();
  Object.assign(game.players[0], { id: first, name: winner.name });
  Object.assign(game.players[1], { id: second, name: loser.name });
  Object.assign(game, { matchId, phase: "finished", finishedAt: 200, winner: first });
  game.players.length = 2;
  const dealt: GameEvent = {
    sequence: 1,
    match_id: matchId,
    revision: game.revision,
    round: 1,
    type: "round_dealt",
    player_id: null,
    source: "system",
    command_id: null,
    occurred_at: 200,
    payload: JSON.stringify({ order: [first, second], players: [] }),
  };
  await env.DB.batch([
    ...eventStatements(env.DB, game, [dealt]),
    ...historyStatements(env.DB, game, 1),
  ]);
}

test("the first login keeps the player and their stats", async () => {
  const [phone, rival] = [guest(1), guest(2)];
  await finish("match", phone, rival);
  expect(await stats(phone)).toMatchObject({ loggedIn: false, player: { wins: 1 } });
  await logIn(phone, "user_1");
  expect(await stats(phone)).toMatchObject({
    loggedIn: true,
    player: { matches: 1, wins: 1 },
    profile: { name: phone.name },
  });
});

test("a second device joins the account, adds its stats, and counts its unfinished match", async () => {
  const [phone, browser, rival] = [guest(1), guest(2), guest(3)];
  await finish("one", phone, rival);
  await finish("two", rival, browser);
  await logIn(phone, "user_1");
  await logIn(browser, "user_1");
  await logIn(browser, "user_1");
  await finish("three", rival, browser);

  const both = await Promise.all([phone, browser].map(stats));
  for (const each of both)
    expect(each).toMatchObject({
      loggedIn: true,
      player: { matches: 3, wins: 1, secondPlaces: 2 },
      profile: { name: phone.name },
    });
  expect(both[0].leaders.map(({ name, you }) => ({ name, you }))).toEqual([
    { name: rival.name, you: false },
    { name: phone.name, you: true },
  ]);
});

test("a device that never played can log in", async () => {
  const [phone, browser] = [guest(1), guest(2)];
  await logIn(phone, "user_1");
  await logIn(browser, "user_1");
  expect(await stats(browser)).toMatchObject({ loggedIn: true, profile: { name: phone.name } });
});

test("a forged, expired, or missing token does not log in", async () => {
  const player = guest(1);
  const forged = `${(await proof("user_1")).slice(0, -8)}AAAAAAAA`;
  for (const token of [forged, await proof("user_1", -30), "nonsense", undefined])
    expect((await call(player, "login", "POST", { token })).status).toBe(400);
  expect((await stats(player)).loggedIn).toBe(false);
});

test("deleting an account frees all its devices and removes the login", async () => {
  const [phone, browser, rival] = [guest(1), guest(2), guest(3)];
  await finish("one", phone, rival);
  await finish("two", browser, rival);
  await logIn(phone, "user_1");
  await logIn(browser, "user_1");
  expect((await call(browser, "profile", "DELETE")).status).toBe(204);
  for (const player of [phone, browser])
    expect(await stats(player)).toMatchObject({
      loggedIn: false,
      player: { matches: 0 },
      profile: { name: "" },
    });
  expect(
    await env.DB.prepare("SELECT COUNT(*) AS n FROM match_results WHERE display_name IN (?,?)")
      .bind(phone.name, browser.name)
      .first("n"),
  ).toBe(0);

  await logIn(phone, "user_2");
  expect(await stats(phone)).toMatchObject({ loggedIn: true, profile: { name: phone.name } });
});

test.each([
  { account: "down", status: 503, loggedIn: true },
  { account: "gone", status: 204, loggedIn: false },
])(
  "deleting while the login is $account answers $status",
  async ({ account, status, loggedIn }) => {
    const phone = guest(1);
    await logIn(phone, account);
    expect((await call(phone, "profile", "DELETE")).status).toBe(status);
    expect((await stats(phone)).loggedIn).toBe(loggedIn);
  },
);
