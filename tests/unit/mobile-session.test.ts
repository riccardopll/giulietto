import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { Session } from "../../mobile/src/session/session";
import { view, type Game } from "../../src/shared/game";
import { gameFixture, lobbyFixture, Socket } from "./helpers";

const lobby = (change: Partial<Game> = {}) => view({ ...lobbyFixture(), ...change }, "p0");
const match = (change: Partial<Game> = {}) => view({ ...gameFixture(), ...change }, "p0");
const body = (call: number) => JSON.parse(request.mock.calls[call][1]!.body as string);

let request: ReturnType<typeof vi.fn<typeof fetch>>;
let remember: ReturnType<typeof vi.fn<(key: "name" | "room", value: string) => void>>;
let notify: ReturnType<typeof vi.fn<(id: string, error: unknown) => void>>;
let session: Session;

function open(room = "") {
  session = new Session({
    token: () => "guest-token",
    locale: () => "it",
    name: "bot_1",
    room,
    host: { base: "https://game.test", hidden: () => false, watch: () => () => {} },
    remember,
    notify,
    dismiss: vi.fn(),
  });
  return session;
}

function sync(state = session.getState().game!) {
  const socket = Socket.sockets.at(-1)!;
  socket.open();
  socket.receive({ type: "state", state });
  return socket;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("WebSocket", Socket);
  request = vi.fn<typeof fetch>().mockImplementation(async () => Response.json(lobby()));
  vi.stubGlobal("fetch", request);
  Socket.sockets = [];
  remember = vi.fn();
  notify = vi.fn();
});

afterEach(() => {
  session.stop();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test("rejoins the remembered table when the app starts", async () => {
  await open("ABCDEFGH").start();

  expect(request.mock.calls[0][0]).toBe("https://game.test/api/game");
  expect(body(0)).toMatchObject({ action: "join", code: "ABCDEFGH", name: "bot_1" });
  expect(session.getState().game?.code).toBe("ABCDEFGH");
  expect(Socket.sockets[0].url).toBe("wss://game.test/api/game/socket?code=ABCDEFGH");
  expect(session.getState().connection).toBe("connecting");
  sync();
  expect(session.getState().connection).toBe("");
});

test("forgets a remembered table that is gone and keeps one it could not reach", async () => {
  request.mockResolvedValueOnce(Response.json({ error: "tableNotFound" }, { status: 400 }));
  await open("ABCDEFGH").start();
  expect(remember).toHaveBeenCalledWith("room", "");
  expect(notify).not.toHaveBeenCalled();

  remember.mockClear();
  request.mockRejectedValueOnce(new TypeError("Offline"));
  await open("ABCDEFGH").start();
  expect(remember).not.toHaveBeenCalled();
  expect(session.getState().game).toBeNull();
  expect(notify).toHaveBeenCalledOnce();
  await session.start();
  expect(session.getState().game?.code).toBe("ABCDEFGH");
});

test("retries the same entry command with the same command id", async () => {
  request.mockResolvedValueOnce(Response.json({ error: "unavailable" }, { status: 503 }));
  open();
  expect(await session.act({ action: "create" })).toBe(false);
  expect(await session.act({ action: "create" })).toBe(true);
  expect(body(1).commandId).toBe(body(0).commandId);
  expect(remember).toHaveBeenCalledWith("room", "ABCDEFGH");

  session.stop();
  request.mockResolvedValueOnce(Response.json({ error: "unavailable" }, { status: 503 }));
  open();
  await session.act({ action: "create" });
  await session.act({ action: "match" });
  expect(body(3).commandId).not.toBe(body(2).commandId);
});

test("drops a snapshot older than the one shown and reports the rest with their arrival", async () => {
  vi.setSystemTime(5000);
  const seen: [number, number][] = [];
  await open().act({ action: "create" });
  session.watch((game, at) => seen.push([game.revision, at]));
  const socket = sync(lobby({ revision: 3 }));
  vi.setSystemTime(6000);
  socket.receive({ type: "state", state: lobby({ revision: 2 }) });
  socket.receive({ type: "state", state: lobby({ revision: 3 }) });

  expect(session.getState().game?.revision).toBe(3);
  expect(session.getState().at).toBe(6000);
  expect(seen).toEqual([
    [3, 5000],
    [3, 6000],
  ]);
});

test("sends table commands over the socket and leaves over HTTP", async () => {
  await open().act({ action: "create" });
  const socket = sync();
  const added = session.act({ action: "addBot" });
  const message = JSON.parse(socket.send.mock.calls[0][0]);
  expect(message).toMatchObject({ action: "addBot" });
  expect(session.getState().busy).toBe(true);
  expect(await session.act({ action: "start" })).toBe(false);
  socket.receive({ type: "ack", commandId: message.commandId, state: lobby({ revision: 1 }) });
  expect(await added).toBe(true);
  expect(session.getState().busy).toBe(false);

  request.mockResolvedValueOnce(Response.json({ ok: true }));
  expect(await session.act({ action: "leave" })).toBe(true);
  expect(body(1)).toMatchObject({ action: "leave", code: "ABCDEFGH" });
  expect(session.getState().game).toBeNull();
  expect(remember).toHaveBeenLastCalledWith("room", "");
  expect(socket.close).toHaveBeenCalledWith(1000, "Leaving table");
});

test("leaves a lobby even when the request fails but keeps a match", async () => {
  await open().act({ action: "create" });
  request.mockRejectedValueOnce(new TypeError("Offline"));
  expect(await session.act({ action: "leave" })).toBe(false);
  expect(session.getState().game).toBeNull();
  expect(notify).not.toHaveBeenCalled();

  request.mockResolvedValueOnce(Response.json(match()));
  await session.open("ABCDEFGH");
  request.mockRejectedValueOnce(new TypeError("Offline"));
  expect(await session.act({ action: "leave" })).toBe(false);
  expect(session.getState().game?.phase).toBe("bidding");
  request.mockResolvedValueOnce(Response.json({ ok: true }));
  expect(notify).toHaveBeenCalledOnce();
  expect(await session.act({ action: "leave" })).toBe(true);
  expect(session.getState().game).toBeNull();
});

test("goes home with the reason when the host removes the player", async () => {
  await open().act({ action: "create" });
  sync().receive({ type: "removed" });

  expect(session.getState().game).toBeNull();
  expect(remember).toHaveBeenLastCalledWith("room", "");
  expect(notify).toHaveBeenCalledWith("game-error", "removed");
});

test("goes home when the server closes the seat, but not for its own leave", async () => {
  await open().act({ action: "create" });
  sync().disconnect(4002, "otherTab");
  expect(session.getState().game).toBeNull();
  expect(notify).toHaveBeenCalledWith("game-error", "otherTab");

  notify.mockClear();
  request.mockResolvedValueOnce(Response.json(match()));
  await session.open("ABCDEFGH");
  const socket = sync();
  let leave!: (response: Response) => void;
  request.mockReturnValueOnce(new Promise((resolve) => (leave = resolve)));
  const left = session.act({ action: "leave" });
  socket.disconnect(4001, "leftTable");
  leave(Response.json({ ok: true }));
  expect(await left).toBe(true);
  expect(session.getState().game).toBeNull();
  expect(notify).not.toHaveBeenCalled();
});

test("moves to the rematch lobby after inviting", async () => {
  const finished = match({ phase: "finished", winner: "p0" });
  request.mockResolvedValueOnce(Response.json(finished));
  await open("ABCDEFGH").start();
  const socket = sync();
  const trips: boolean[] = [];
  session.subscribe(() => trips.push(session.getState().travelling));
  const invited = session.rematch();
  const message = JSON.parse(socket.send.mock.calls[0][0]);
  expect(message).toMatchObject({ action: "rematch" });
  request.mockResolvedValueOnce(Response.json(lobby({ code: "REMATCH2" })));
  socket.receive({
    type: "ack",
    commandId: message.commandId,
    state: { ...finished, rematch: { code: "REMATCH2", by: "p0", expiresAt: 1 } },
  });
  await invited;

  expect(trips.indexOf(false)).toBe(trips.length - 1);
  expect(body(1)).toMatchObject({ action: "join", code: "REMATCH2" });
  expect(session.getState().game?.code).toBe("REMATCH2");
  expect(remember).toHaveBeenLastCalledWith("room", "REMATCH2");
  expect(socket.close).toHaveBeenCalledWith(1000, "Leaving table");
  expect(Socket.sockets[1].url).toContain("code=REMATCH2");
});

test("keeps the name the table gives the player", async () => {
  request.mockResolvedValueOnce(Response.json({ ...lobby(), viewerName: "bot_2" }));
  await open().act({ action: "create" });
  expect(session.getState().name).toBe("bot_2");
  expect(remember).toHaveBeenCalledWith("name", "bot_2");
});

test("opens an invite from the home screen, a lobby and a finished match", async () => {
  open();
  for (const [code, change] of [
    ["LOBBYAAA", {}],
    ["FINISHED", { phase: "finished", winner: "p0" }],
    ["LOBBYBBB", {}],
  ] as const) {
    request.mockResolvedValueOnce(Response.json(match({ phase: "lobby", ...change, code })));
    await session.open(code);
    expect(session.getState().game?.code).toBe(code);
    expect(remember).toHaveBeenLastCalledWith("room", code);
  }
  expect(request).toHaveBeenCalledTimes(3);
  await session.open("LOBBYBBB");
  await session.open("");
  expect(request).toHaveBeenCalledTimes(3);
});

test("keeps a live match when an invite opens, unless the player is out", async () => {
  request.mockResolvedValueOnce(Response.json(match()));
  await open().open("ABCDEFGH");
  await session.open("OTHERONE");
  expect(session.getState().game?.code).toBe("ABCDEFGH");
  expect(notify).toHaveBeenCalledWith("game-error", "finishFirst");

  const out = match({ revision: 1 });
  out.players[0].lives = 0;
  sync(out);
  request.mockResolvedValueOnce(Response.json(lobby({ code: "OTHERONE" })));
  await session.open("OTHERONE");
  expect(session.getState().game?.code).toBe("OTHERONE");
});

test("an invite opened while the app rejoins a table waits its turn", async () => {
  open("ABCDEFGH");
  const started = session.start();
  request.mockResolvedValueOnce(Response.json(lobby({ code: "OTHERONE" })));
  await session.open("OTHERONE");
  expect(request).toHaveBeenCalledOnce();
  await started;
  await vi.waitFor(() => expect(session.getState().game?.code).toBe("OTHERONE"));
});

test("gives every table the address for notifications, also when it arrives late", async () => {
  const sent = (socket: Socket) => socket.send.mock.calls.map(([text]) => text).join();
  await open("ABCDEFGH").start();
  const first = sync();
  expect(sent(first)).not.toContain("notify");
  session.reachAt("ExponentPushToken[abc]");
  session.reachAt("ExponentPushToken[abc]");
  expect(sent(first).match(/notify/g)).toHaveLength(1);

  request.mockResolvedValueOnce(Response.json(lobby({ code: "BCDEFGHJ" })));
  await session.moveTo("BCDEFGHJ");
  const push = { token: "ExponentPushToken[abc]", locale: "it" };
  expect(sent(sync())).toContain(JSON.stringify({ action: "notify", push }).slice(0, -1));
});
