import { env, runDurableObjectAlarm, runInDurableObject } from "cloudflare:test";
import { afterEach, expect, test, vi } from "vitest";
import {
  findPlayer,
  LOBBY_SEAT_MS,
  ONLINE_SEAT_MS,
  SEATS,
  START_PAUSE_MS,
  type GameView,
} from "../../src/shared/game";
import { api, guest } from "./helpers";

const match = { action: "match" };

afterEach(() => vi.useRealTimers());

function freeze() {
  vi.useFakeTimers({ toFake: ["Date"] });
  const start = Date.now();
  return (after: number) => vi.setSystemTime(start + after);
}
const alarm = (code: string) => runDurableObjectAlarm(env.ROOMS.getByName(code));

test("players online share one table that has no host and starts by itself", async () => {
  const at = freeze();
  const [first, second, third] = [guest(1), guest(2), guest(3)];
  const alone = await api.state(first, match);
  const { code } = alone;
  expect(alone).toMatchObject({ phase: "lobby", host: "", deadline: 0 });
  const paired = await api.state(second, match);
  expect(paired).toMatchObject({ code, deadline: Date.now() + START_PAUSE_MS });
  at(5000);
  const joined = await api.state(third, match);
  expect(joined).toMatchObject({ code, host: "", deadline: Date.now() + START_PAUSE_MS });
  await api.connect(first, code);
  await api.connect(second, code);
  await api.connect(third, code);
  at(joined.deadline - alone.serverTime - 1);
  await alarm(code);
  expect(await (await api.get(first, code)).json()).toMatchObject({ phase: "lobby" });
  at(joined.deadline - alone.serverTime);
  await alarm(code);
  const started = (await (await api.get(first, code)).json()) as GameView;
  expect(started).toMatchObject({ phase: "bidding", startingLives: 3, turnSeconds: 20 });
  expect(started.players).toHaveLength(3);
  const next = await api.state(guest(4), match);
  expect(next).toMatchObject({ phase: "lobby", spectating: false });
  expect(next.code).not.toBe(code);
});

test("a player who disconnects just before the start is not dealt in", async () => {
  const at = freeze();
  const [first, second, third] = [guest(1), guest(2), guest(3)];
  const { code } = await api.state(first, match);
  await api.state(second, match);
  const { you } = await api.state(third, match);
  const observer = await api.connect(first, code);
  await api.connect(second, code);
  const leaving = await api.connect(third, code);
  at(START_PAUSE_MS - 1000);
  leaving.close();
  await expect.poll(() => findPlayer(observer.latest()!, you)?.connected).toBe(false);
  at(START_PAUSE_MS);
  await alarm(code);
  const started = (await (await api.get(first, code)).json()) as GameView;
  expect(started.phase).toBe("bidding");
  expect(started.players).toHaveLength(2);
});

test("a full online table starts straight away", async () => {
  const { code } = await api.state(guest(1), match);
  const joined = await Promise.all(
    Array.from({ length: SEATS - 1 }, (_, index) => api.state(guest(index + 2), match)),
  );
  expect(joined.every((state) => state.code === code)).toBe(true);
  expect(joined.filter((state) => state.phase === "bidding")).toHaveLength(1);
  const next = await api.state(guest(1), match);
  expect(next.code).not.toBe(code);
});

test("nobody can change, invite bots to or empty an online table once it is shared", async () => {
  const first = guest(1);
  const { code } = await api.state(first, match);
  const other = await api.state(guest(2), match);
  for (const input of [{ action: "addBot" }, { action: "kick", playerId: other.you }])
    expect((await api.post(first, { ...input, code })).status).toBe(400);
  const settings = { action: "settings", option: "startingLives", value: 5 };
  expect(await api.state(first, { ...settings, code })).toMatchObject({
    startingLives: 3,
    deadline: other.deadline,
  });
});

test("any player online can start without waiting, and a second tap changes nothing", async () => {
  const [first, second] = [guest(1), guest(2)];
  const { code } = await api.state(first, match);
  await api.state(second, match);
  const started = await api.state(second, { action: "start", code });
  expect(started.phase).toBe("bidding");
  expect(started.players.filter((player) => player.bot)).toHaveLength(0);
  const again = await api.state(first, { action: "start", code });
  expect(again).toMatchObject({ matchId: started.matchId, deadline: started.deadline });
});

test("a player alone online picks the rules, which last until the table is empty", async () => {
  const [first, second] = [guest(1), guest(2)];
  const { code } = await api.state(first, match);
  await api.state(first, { action: "settings", option: "startingLives", value: 5, code });
  const joined = await api.state(second, match);
  expect(joined.players.map((player) => player.lives)).toEqual([5, 5]);
  await api.state(first, { action: "leave", code });
  await api.state(second, { action: "leave", code });
  expect(await api.state(first, match)).toMatchObject({ code, startingLives: 3 });
});

test("playing online again never returns to the match a player left or finished", async () => {
  const first = guest(1);
  const { code } = await api.state(first, match);
  await api.state(first, { action: "start", code });
  await api.state(first, { action: "leave", code });
  const next = await api.state(first, match);
  expect(next).toMatchObject({ phase: "lobby" });
  expect(next.code).not.toBe(code);
});

test("a player alone online can fill the table with bots", async () => {
  const first = guest(1);
  const { code } = await api.state(first, match);
  const started = await api.state(first, { action: "start", code });
  expect(started.phase).toBe("bidding");
  expect(started.players.filter((player) => player.bot)).toHaveLength(SEATS - 1);
});

test("an online table waits as long as its player does and stops counting when they are alone", async () => {
  const [first, second] = [guest(1), guest(2)];
  freeze()(-LOBBY_SEAT_MS * 5);
  const { code } = await api.state(first, match);
  const socket = await api.connect(first, code);
  vi.useRealTimers();
  socket.send("ping");
  await expect
    .poll(() =>
      runInDurableObject(env.ROOMS.getByName(code), (_instance, ctx) =>
        ctx.getWebSocketAutoResponseTimestamp(ctx.getWebSockets()[0]),
      ),
    )
    .not.toBeNull();
  const joined = await api.state(second, match);
  expect(joined.code).toBe(code);
  expect(joined.deadline).toBeGreaterThan(0);
  await api.state(second, { action: "leave", code });
  expect(await (await api.get(first, code)).json()).toMatchObject({ phase: "lobby", deadline: 0 });
  expect((await api.state(second, match)).code).toBe(code);
});

test("a player who went quiet online takes the seat back on return", async () => {
  const at = freeze();
  const first = guest(1);
  const { code, you } = await api.state(first, match);
  const asleep = await api.connect(first, code);
  at(LOBBY_SEAT_MS);
  const alone = await api.state(guest(2), match);
  expect(alone).toMatchObject({ code, deadline: 0 });
  expect(alone.players).toHaveLength(1);
  expect(await asleep.closed).toMatchObject({ code: 4000 });
  const back = await api.state(first, { action: "join", code, resume: true });
  expect(findPlayer(back, you)).toBeDefined();
  expect(back.deadline).toBe(Date.now() + START_PAUSE_MS);
});

test("a player who left the app loses the seat and cannot return to a started match", async () => {
  const at = freeze();
  const [first, second] = [guest(1), guest(2)];
  const { code } = await api.state(first, match);
  await api.state(second, match);
  await api.connect(first, code);
  at(ONLINE_SEAT_MS);
  await alarm(code);
  const waiting = (await (await api.get(first, code)).json()) as GameView;
  expect(waiting).toMatchObject({ phase: "lobby", deadline: 0 });
  expect(waiting.players).toHaveLength(1);
  await api.state(first, { action: "start", code });
  const late = await api.post(second, { action: "join", code, resume: true });
  expect(late.status).toBe(400);
  expect(await late.json()).toEqual({ error: "tableClosed" });
});
