import { GameConnection, type Host } from "../../../src/client/game-connection";
import { GameRequestError, requestGame } from "../../../src/client/game-request";
import { isTableCommand, type EntryCommand, type TableCommand } from "../../../src/shared/commands";
import type { GameView } from "../../../src/shared/game";

export type SessionState = {
  name: string;
  game: GameView | null;
  at: number;
  busy: boolean;
  connection: string;
};

export type SessionDeps = {
  token: string;
  name: string;
  room: string;
  host: Host;
  remember: (key: "name" | "room", value: string) => void;
  notify: (id: string, error: unknown, retry?: () => void) => void;
  dismiss: (id: string) => void;
};

const LIVE = ["", "connecting", "reconnecting"];

export class Session {
  private state: SessionState;
  private listeners = new Set<() => void>();
  private watchers = new Set<(game: GameView, at: number) => void>();
  private transport: GameConnection | null = null;
  private link: object | null = null;
  private attempt: { payload: string; commandId: string } | null = null;
  private pending = 0;
  private leaving = false;

  constructor(private deps: SessionDeps) {
    this.state = { name: deps.name, game: null, at: 0, busy: false, connection: "" };
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };

  getState = () => this.state;

  watch(watcher: (game: GameView, at: number) => void) {
    this.watchers.add(watcher);
    return () => void this.watchers.delete(watcher);
  }

  private set(patch: Partial<SessionState>) {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) listener();
  }

  private hold() {
    this.pending++;
    this.set({ busy: true });
  }

  private release() {
    this.pending--;
    this.set({ busy: this.pending > 0 });
  }

  private request(command: Parameters<typeof requestGame>[1]) {
    return requestGame(this.deps.token, command, undefined, this.deps.host.base);
  }

  rename(name: string) {
    if (name === this.state.name) return;
    this.deps.remember("name", name);
    this.set({ name });
  }

  private accept(next: GameView) {
    const previous = this.state.game;
    if (previous && previous.code === next.code && next.revision < previous.revision) return;
    const moved = !previous || previous.code !== next.code;
    const at = Date.now();
    this.state = { ...this.state, game: next, at };
    if (moved || previous.viewerName !== next.viewerName) this.rename(next.viewerName);
    if (moved) {
      this.deps.remember("room", next.code);
      this.connect(next);
    }
    this.set({});
    for (const watcher of this.watchers) watcher(next, at);
  }

  private connect(game: GameView) {
    const link = (this.link = {});
    this.transport?.stop();
    this.transport = new GameConnection(
      game.code,
      this.deps.token,
      game.viewerName,
      (state) => {
        if (this.link === link) this.accept(state);
      },
      (code) => {
        if (this.link !== link) return;
        if (LIVE.includes(code)) this.set({ connection: code });
        else if (!this.leaving) this.closed(code);
      },
      (message) => {
        if (this.link === link) this.closed(message);
      },
      this.deps.host,
    );
  }

  private drop() {
    this.link = null;
    this.transport?.stop();
    this.transport = null;
    this.state = { ...this.state, game: null, at: 0, connection: "" };
  }

  private reset() {
    this.drop();
    this.attempt = null;
    this.deps.remember("room", "");
    this.deps.dismiss("game-error");
    this.set({});
  }

  private closed(message: string) {
    this.reset();
    this.deps.notify("game-error", message);
  }

  async start(code = this.deps.room) {
    if (!code || this.state.game || this.pending) return;
    this.hold();
    this.deps.dismiss("game-error");
    try {
      this.accept(
        await this.request({
          action: "join",
          code,
          name: this.state.name || "Guest",
          resume: true,
        }),
      );
    } catch (error) {
      if (error instanceof GameRequestError && !error.retryable) this.deps.remember("room", "");
      else this.deps.notify("game-error", error, () => void this.start(code));
    } finally {
      this.release();
    }
  }

  async act(input: EntryCommand | TableCommand, code = "") {
    const leave = input.action === "leave";
    if (this.pending && !leave) return false;
    this.hold();
    this.leaving = leave;
    this.deps.dismiss("game-error");
    const game = this.state.game;
    try {
      let next: GameView;
      if (game && this.transport && !leave && isTableCommand(input)) {
        next = await this.transport.command(input);
      } else {
        const command = { name: this.state.name || "Guest", code: game?.code || code, ...input };
        const payload = JSON.stringify(command);
        if (input.action === "join" || this.attempt?.payload !== payload)
          this.attempt = { payload, commandId: crypto.randomUUID() };
        next = await this.request({ ...command, commandId: this.attempt.commandId });
        this.attempt = null;
      }
      if (leave) this.reset();
      else this.accept(next);
      return true;
    } catch (error) {
      if (error instanceof GameRequestError && !error.retryable) this.attempt = null;
      if (game && this.state.game?.code !== game.code) return false;
      if (leave && this.state.game?.phase === "lobby") this.reset();
      else if (leave) this.deps.notify("game-error", error, () => void this.act(input));
      else this.deps.notify("game-error", error);
      return false;
    } finally {
      if (leave) this.leaving = false;
      this.release();
    }
  }

  async moveTo(code: string) {
    if (this.pending) return;
    this.hold();
    this.deps.dismiss("game-error");
    try {
      const next = await this.request({
        action: "join",
        code,
        name: this.state.name || "Guest",
      });
      this.drop();
      this.accept(next);
    } catch (error) {
      this.deps.notify("game-error", error, () => void this.moveTo(code));
    } finally {
      this.release();
    }
  }

  async rematch() {
    if (!(await this.act({ action: "rematch" }))) return;
    const code = this.state.game?.rematch?.code;
    if (code) await this.moveTo(code);
  }

  async renameSeat(name: string) {
    await this.act({ action: "rename", name });
    return this.state.game?.viewerName === name.trim();
  }

  stop() {
    this.drop();
  }
}
