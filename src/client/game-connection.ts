import type { TableCommand } from "../shared/commands";
import type { GameView } from "../shared/game";
import { GameError, type ErrorCode } from "../shared/game-error";
import { GameRequestError, requestGame } from "./game-request";
type Pending = {
  message: string;
  resolve: (state: GameView) => void;
  reject: (error: Error) => void;
  timeout: number;
};

const CLOSED: ErrorCode = "connectionClosed";
const REMOVED: ErrorCode = "removed";
const CONNECTING: ErrorCode = "connecting";
const RECONNECTING: ErrorCode = "reconnecting";
const PING_MS = 10000;
const REPLY_MS = 5000;
const CONNECT_MS = 10000;
const AWAY_MS = 5000;

export type Host = {
  base: string;
  hidden: () => boolean;
  watch: (wake: () => void) => () => void;
};

export const page: Host = {
  base: "",
  hidden: () => typeof document !== "undefined" && document.visibilityState === "hidden",
  watch(wake) {
    if (typeof document !== "undefined") document.addEventListener("visibilitychange", wake);
    if (typeof window !== "undefined") window.addEventListener("online", wake);
    return () => {
      if (typeof document !== "undefined") document.removeEventListener("visibilitychange", wake);
      if (typeof window !== "undefined") window.removeEventListener("online", wake);
    };
  },
};

export class GameConnection {
  private socket?: WebSocket;
  private stopped = false;
  private attempt = 0;
  private retry?: number;
  private heartbeat?: number;
  private watchdog?: number;
  private joining?: AbortController;
  private synced = false;
  private hiddenAt?: number;
  private closedReason: string = CLOSED;
  private pending = new Map<string, Pending>();
  private unwatch: () => void;
  private wake = () => {
    if (this.stopped) return;
    if (this.host.hidden()) {
      this.hiddenAt ??= Date.now();
      return;
    }
    const away = this.hiddenAt === undefined ? 0 : Date.now() - this.hiddenAt;
    this.hiddenAt = undefined;
    if (this.retry !== undefined) {
      clearTimeout(this.retry);
      this.retry = undefined;
      void this.rejoin();
    } else if (this.socket && away > AWAY_MS) this.replace(this.socket, "Resumed");
    else if (this.socket?.readyState === WebSocket.OPEN) this.send(this.socket, "ping");
  };
  constructor(
    private code: string,
    private token: string,
    private name: string,
    private accept: (state: GameView) => void,
    private status: (code: string) => void,
    private closed: (message: string) => void,
    private host: Host = page,
  ) {
    this.unwatch = host.watch(this.wake);
    this.connect();
  }
  private expect(ws: WebSocket, ms: number) {
    this.watchdog ??= setTimeout(() => this.replace(ws, "No reply"), ms);
  }
  private replace(ws: WebSocket, reason: string) {
    ws.onopen = ws.onmessage = ws.onclose = ws.onerror = null;
    clearInterval(this.heartbeat);
    clearTimeout(this.watchdog);
    this.watchdog = undefined;
    this.socket = undefined;
    ws.close(4000, reason);
    this.attempt++;
    this.status(RECONNECTING);
    void this.rejoin();
  }
  private send(ws: WebSocket, message: string) {
    ws.send(message);
    this.expect(ws, REPLY_MS);
  }
  private connect() {
    if (this.stopped) return;
    this.synced = false;
    const origin = (this.host.base || location.origin).replace(/^http/, "ws");
    const ws = (this.socket = new WebSocket(`${origin}/api/game/socket?code=${this.code}`, [
      "giulietto",
      this.token,
    ]));
    this.status(this.attempt ? RECONNECTING : CONNECTING);
    this.expect(ws, CONNECT_MS);
    ws.onopen = () => {
      if (this.stopped || this.socket !== ws) return;
      this.heartbeat = setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) this.send(ws, "ping");
      }, PING_MS);
    };
    ws.onmessage = (event) => {
      if (this.stopped || this.socket !== ws) return;
      if (event.data === "pong" && !this.synced) return;
      clearTimeout(this.watchdog);
      this.watchdog = undefined;
      if (event.data === "pong") return;
      const message = JSON.parse(event.data);
      if (message.type === "state") {
        this.name = message.state.viewerName;
        this.accept(message.state);
        this.status("");
        this.attempt = 0;
        if (!this.synced) {
          this.synced = true;
          for (const p of this.pending.values()) this.send(ws, p.message);
        }
      } else if (message.type === "removed") {
        this.closedReason = REMOVED;
        this.stop();
        this.closed(REMOVED);
      } else if (message.type === "ack" || message.type === "error") {
        const p = this.pending.get(message.commandId);
        if (!p) return;
        clearTimeout(p.timeout);
        this.pending.delete(message.commandId);
        if (message.type === "error") p.reject(new Error(message.error));
        else p.resolve(message.state);
      }
    };
    ws.onclose = (event) => {
      clearInterval(this.heartbeat);
      clearTimeout(this.watchdog);
      this.watchdog = undefined;
      if (this.stopped) return;
      if (event.code === 4001 || event.code === 4002) {
        this.closedReason = event.reason || CLOSED;
        this.status(this.closedReason);
        this.stop();
        return;
      }
      this.reconnect();
    };
    ws.onerror = () => ws.close();
  }
  private reconnect() {
    if (this.stopped) return;
    this.status(RECONNECTING);
    const delay = Math.min(10000, 500 * 2 ** this.attempt++) + Math.random() * 250;
    this.retry = setTimeout(() => {
      this.retry = undefined;
      void this.rejoin();
    }, delay);
  }
  private async rejoin() {
    if (this.stopped) return;
    if (this.synced) {
      this.connect();
      return;
    }
    const controller = (this.joining = new AbortController());
    try {
      await requestGame(
        this.token,
        { action: "join", code: this.code, name: this.name, resume: true },
        controller,
        this.host.base,
      );
      if (this.stopped) return;
      this.connect();
    } catch (error) {
      if (this.stopped) return;
      if (error instanceof GameRequestError && !error.retryable) {
        this.closedReason = error.message;
        this.stop();
        this.closed(error.message);
      } else this.reconnect();
    } finally {
      this.joining = undefined;
    }
  }
  command(input: TableCommand) {
    if (this.stopped) return Promise.reject(new Error(this.closedReason));
    const commandId = crypto.randomUUID();
    const message = JSON.stringify({ ...input, commandId });
    return new Promise<GameView>((resolve, reject) => {
      const timeout = setTimeout(() => {
        this.pending.delete(commandId);
        reject(new GameError("interrupted"));
      }, 30000);
      this.pending.set(commandId, { message, resolve, reject, timeout });
      if (this.synced && this.socket?.readyState === WebSocket.OPEN)
        this.send(this.socket, message);
    });
  }
  stop() {
    this.stopped = true;
    clearTimeout(this.retry);
    clearInterval(this.heartbeat);
    clearTimeout(this.watchdog);
    this.unwatch();
    this.joining?.abort();
    this.socket?.close(1000, "Leaving table");
    for (const p of this.pending.values()) {
      clearTimeout(p.timeout);
      p.reject(new Error(this.closedReason));
    }
    this.pending.clear();
  }
}
