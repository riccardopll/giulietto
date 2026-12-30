import { GameError } from "../../../src/shared/game-error";
import type { Profile, StatsResponse } from "../../../src/shared/player-stats";

type StatsState = {
  data: StatsResponse | null;
  error: boolean;
  loading: boolean;
  saving: boolean;
};

type StatsDeps = {
  token: () => string;
  base: string;
  notify: (id: string, error: unknown) => void;
  dismiss: (id: string) => void;
  profile: (profile: Profile) => void;
};

const TIMEOUT_MS = 10000;

export class Stats {
  private state: StatsState = { data: null, error: false, loading: false, saving: false };
  private listeners = new Set<() => void>();
  private version = 0;

  constructor(private deps: StatsDeps) {}

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };

  getState = () => this.state;

  private set(patch: Partial<StatsState>) {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) listener();
  }

  private async fetch(path: string, init: RequestInit = {}) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      return await fetch(`${this.deps.base}${path}`, {
        ...init,
        headers: { "Content-Type": "application/json", "x-player-token": this.deps.token() },
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timeout);
    }
  }

  async load() {
    const current = ++this.version;
    this.deps.dismiss("stats-error");
    this.set({ loading: true, error: false });
    try {
      const response = await this.fetch("/api/stats");
      if (!response.ok) throw new GameError("statsFailed");
      const data = (await response.json()) as StatsResponse;
      if (current !== this.version) return;
      this.set({ data, loading: false, error: false });
      if (data.profile.name) this.deps.profile(data.profile);
    } catch {
      if (current !== this.version) return;
      this.set({ loading: false, error: true });
      this.deps.notify("stats-error", new GameError("statsFailed"));
    }
  }

  async save(profile: Profile) {
    this.set({ saving: true });
    try {
      const response = await this.fetch("/api/profile", {
        method: "POST",
        body: JSON.stringify(profile),
      });
      const next = (await response.json().catch(() => null)) as
        | (Profile & { error?: string })
        | null;
      if (!response.ok || !next)
        throw next?.error ? new Error(next.error) : new GameError("profileFailed");
      const data = this.state.data;
      this.set({
        data: data && {
          ...data,
          profile: next,
          leaders: data.leaders.map((leader) => (leader.you ? { ...leader, ...next } : leader)),
        },
      });
      this.deps.profile(next);
      void this.load();
    } catch (error) {
      throw error instanceof Error && error.name !== "AbortError" && error.name !== "TypeError"
        ? error
        : new GameError("profileFailed");
    } finally {
      this.set({ saving: false });
    }
  }

  async logIn(token: string, name: string) {
    const response = await this.fetch("/api/login", {
      method: "POST",
      body: JSON.stringify({ token, name }),
    });
    if (!response.ok) throw new GameError("loginFailed");
    return ((await response.json()) as { token: string | null }).token;
  }

  clear() {
    this.version++;
    this.set({ data: null });
  }

  async remove() {
    this.set({ saving: true });
    try {
      const response = await this.fetch("/api/profile", { method: "DELETE" });
      if (!response.ok) throw new GameError("deleteFailed");
    } catch {
      throw new GameError("deleteFailed");
    } finally {
      this.set({ saving: false });
    }
  }
}
