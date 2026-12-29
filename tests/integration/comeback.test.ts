import { env, runDurableObjectAlarm, runInDurableObject } from "cloudflare:test";
import { expect, test, vi } from "vitest";
import { findPlayer, type Game } from "../../src/shared/game";
import { api, guest } from "./helpers";

test("a comeback reaches the knocked-out players who left and can be notified", async () => {
  const [reachable, silent, last, rival] = [guest(1), guest(2), guest(3), guest(4)];
  const { code, you: host } = await api.state(reachable, { action: "create" });
  const { you: quiet } = await api.state(silent, { action: "join", code });
  await api.state(last, { action: "join", code });
  await api.state(rival, { action: "join", code });
  await api.state(reachable, { action: "start", code });
  const push = { token: "ExponentPushToken[abc-123]", locale: "it" };
  const bad = { action: "notify", push: { ...push, token: "https://example.com" }, code };
  expect((await api.post(reachable, bad)).status).toBe(400);
  await api.state(reachable, { action: "notify", push, code });
  const seen = await api.state(rival, { action: "join", code });
  expect(JSON.stringify(seen)).not.toContain(push.token);

  const room = env.ROOMS.getByName(code);
  const edit = (change: (game: Game) => void) =>
    runInDurableObject(room, (_instance, ctx) => {
      const stored = ctx.storage.kv.get("room") as { game: Game };
      change(stored.game);
      ctx.storage.kv.put("room", stored);
    });
  await edit((game) => {
    const out = [host, quiet];
    for (const player of game.players) if (out.includes(player.id)) player.lives = 0;
    game.order = game.order.filter((id) => !out.includes(id));
    game.turn = 0;
  });
  for (const player of [reachable, silent])
    expect((await api.post(player, { action: "leave", code })).status).toBe(200);
  await edit((game) => {
    for (const player of game.players) {
      player.hand = [];
      if (player.lives) Object.assign(player, { lives: 1, bid: 1, taken: 0 });
    }
    game.phase = "trick";
    game.lastWinner = game.order[0];
    game.deadline = Date.now() - 1;
  });

  const send = vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(async () => Response.json({ data: [{ status: "ok" }] }));
  await runDurableObjectAlarm(room);
  await expect.poll(() => send.mock.calls.length).toBe(1);
  expect(JSON.parse(send.mock.calls[0][1]!.body as string)).toEqual([
    expect.objectContaining({
      to: push.token,
      title: "Torna subito al tavolo",
      data: { table: code },
    }),
  ]);
  const back = await api.state(reachable, { action: "join", code });
  expect(back).toMatchObject({ tie: true, spectating: false });
  expect(findPlayer(back, host)).toMatchObject({ lives: 1 });
  expect(findPlayer(back, quiet)).toMatchObject({ lives: 0, forfeited: true });
});
