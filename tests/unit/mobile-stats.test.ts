import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { Stats } from "../../mobile/src/session/stats";
import type { Leader, Profile, StatsResponse } from "../../src/shared/player-stats";

const player = {
  matches: 2,
  wins: 1,
  secondPlaces: 1,
  acesOfCoinsPlayed: 0,
  averagePrediction: 1.5,
  averageDecisionMs: 2400,
  xp: 40,
  level: 1,
};
const me: Profile = { name: "bot_1", avatar: "king-cups" };
const leaders: Leader[] = [
  { ...player, name: "bot_2", avatar: "queen-cups", you: false },
  { ...player, ...me, you: true },
];
const data: StatsResponse = { player, profile: me, loggedIn: false, place: 2, leaders };

let request: ReturnType<typeof vi.fn<typeof fetch>>;
let notify: ReturnType<typeof vi.fn<(id: string, error: unknown) => void>>;
let profile: ReturnType<typeof vi.fn<(profile: Profile) => void>>;
let login: ReturnType<typeof vi.fn<(loggedIn: boolean) => void>>;
let stats: Stats;

beforeEach(() => {
  request = vi.fn<typeof fetch>().mockImplementation(async () => Response.json(data));
  vi.stubGlobal("fetch", request);
  notify = vi.fn();
  profile = vi.fn();
  login = vi.fn();
  stats = new Stats({
    token: () => "guest-token",
    base: "https://game.test",
    notify,
    dismiss: vi.fn(),
    profile,
    loggedIn: false,
    login,
  });
});

afterEach(() => vi.unstubAllGlobals());

test("loads the stats and hands over the saved profile", async () => {
  await stats.load();
  expect(request.mock.calls[0][0]).toBe("https://game.test/api/stats");
  expect(request.mock.calls[0][1]?.headers).toMatchObject({ "x-player-token": "guest-token" });
  expect(stats.getState()).toMatchObject({ data, error: false, loading: false });
  expect(profile).toHaveBeenCalledWith(me);
});

test("reports a failed load and recovers on the next one", async () => {
  request.mockRejectedValueOnce(new TypeError("Offline"));
  await stats.load();
  expect(stats.getState()).toMatchObject({ data: null, error: true, loading: false });
  expect(notify.mock.calls[0]).toMatchObject(["stats-error", { message: "statsFailed" }]);

  await stats.load();
  expect(stats.getState().data).toEqual(data);
  expect(stats.getState().error).toBe(false);
});

test("remembers the login that the server reports and forgets it on logout", async () => {
  request.mockResolvedValueOnce(Response.json({ ...data, loggedIn: true }));
  await stats.load();
  expect(stats.getState().loggedIn).toBe(true);
  expect(login).toHaveBeenLastCalledWith(true);

  stats.clear(false);
  expect(stats.getState()).toMatchObject({ data: null, loggedIn: false });
  expect(login).toHaveBeenLastCalledWith(false);
});

test("ignores a response that a later load has replaced", async () => {
  let first!: (response: Response) => void;
  request.mockReturnValueOnce(new Promise((resolve) => (first = resolve)));
  const stale = stats.load();
  await stats.load();
  first(Response.json({ ...data, leaders: [] }));
  await stale;
  expect(stats.getState().data?.leaders).toHaveLength(2);
});

test("saves the profile into the stats and the player's own leaderboard row", async () => {
  await stats.load();
  const saved: Profile = { name: "bot_3", avatar: "queen-coins" };
  request.mockResolvedValueOnce(Response.json(saved));
  await stats.save(saved);
  expect(JSON.parse(request.mock.calls[1][1]!.body as string)).toEqual(saved);
  expect(profile).toHaveBeenLastCalledWith(saved);
  expect(stats.getState().data?.profile).toEqual(saved);
  expect(stats.getState().data?.leaders.map((leader) => leader.name)).toEqual(["bot_2", "bot_3"]);
});

test("rejects a refused or unreachable save with the server's reason", async () => {
  request.mockResolvedValueOnce(Response.json({ error: "nameLength" }, { status: 400 }));
  await expect(stats.save(me)).rejects.toThrow("nameLength");
  request.mockRejectedValueOnce(new TypeError("Offline"));
  await expect(stats.save(me)).rejects.toThrow("profileFailed");
  expect(stats.getState().saving).toBe(false);
});
