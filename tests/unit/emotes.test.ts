import { expect, test } from "vitest";
import { emoteWaitMs, sendEmote } from "../../src/shared/emotes";
import { gameFixture } from "./helpers";

test.each(["wow", "chicken"] as const)(
  "%s preserves play state and blocks its sender for a moment",
  (id) => {
    const game = gameFixture();
    const before = structuredClone(game);
    sendEmote(game, "p0", id, 1000);
    expect(game.players[0].emote).toEqual({ id, sentAt: 1000 });
    const withoutEmote = structuredClone(game);
    delete withoutEmote.players[0].emote;
    expect(withoutEmote).toEqual(before);
    const over = 1000 + emoteWaitMs(id);
    expect(() => sendEmote(game, "p0", "thanks", over - 1)).toThrow("emoteCooldown");
    sendEmote(game, "p1", "thanks", 1001);
    sendEmote(game, "p0", "thanks", over);
    expect(game.players[0].emote?.sentAt).toBe(over);
  },
);

test("anyone at the table reacts during play; an id that never joined cannot", () => {
  const game = gameFixture();
  game.spectators = [{ id: "watcher", name: "Observer", seen: 0 }];
  expect(() => sendEmote(game, "never-joined", "wow", 1000)).toThrow("joinFirst");
  game.players[0].lives = 0;
  sendEmote(game, "p0", "wow", 1000);
  sendEmote(game, "watcher", "thanks", 1000);
  expect(game.players[0].emote).toEqual({ id: "wow", sentAt: 1000 });
  expect(game.spectators[0].emote).toEqual({ id: "thanks", sentAt: 1000 });
  game.phase = "results";
  sendEmote(game, "p1", "oops", 1000);
  for (const phase of ["lobby", "finished"] as const) {
    game.phase = phase;
    expect(() => sendEmote(game, "p1", "wow", 5000)).toThrow("emotesPlayOnly");
    expect(() => sendEmote(game, "watcher", "wow", 5000)).toThrow("emotesPlayOnly");
  }
});
