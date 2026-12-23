import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { GameError } from "../shared/game-error";
import { t } from "./i18n";
import { forgetPlayer } from "./player-session";
import { toast } from "./toast";
import type { Profile, StatsResponse } from "../shared/player-stats";
export function usePlayerStats(
  token: string,
  active: boolean,
  onProfile: (profile: Profile) => void,
) {
  const [data, setData] = useState<StatsResponse | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const version = useRef(0);
  const receive = useEffectEvent(onProfile);
  const refresh = useCallback(() => {
    toast.dismiss("stats-error");
    setError(false);
    setAttempt((a) => a + 1);
  }, []);
  useEffect(() => {
    if (!token || !active) return;
    const controller = new AbortController();
    const current = ++version.current;
    fetch("/api/stats", { headers: { "x-player-token": token }, signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new GameError("statsFailed");
        return (await response.json()) as StatsResponse;
      })
      .then((next) => {
        if (controller.signal.aborted || current !== version.current) return;
        setData(next);
        setError(false);
        toast.dismiss("stats-error");
        if (next.profile.name) receive(next.profile);
      })
      .catch(() => {
        if (controller.signal.aborted || current !== version.current) return;
        setError(true);
        toast.show(t.errors.statsFailed, { id: "stats-error" });
      });
    return () => controller.abort();
  }, [token, active, attempt]);
  async function save(profile: Profile) {
    setSaving(true);
    try {
      const response = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-player-token": token },
        body: JSON.stringify(profile),
      }).catch(() => null);
      const next = (await response?.json().catch(() => null)) as
        | (Profile & { error?: string })
        | null;
      if (!response?.ok || !next)
        throw next?.error ? Error(next.error) : new GameError("profileFailed");
      ++version.current;
      setData((current) =>
        current
          ? {
              ...current,
              profile: next,
              leaders: current.leaders.map((p) => (p.you ? { ...p, ...next } : p)),
            }
          : current,
      );
      onProfile(next);
      setAttempt((a) => a + 1);
    } finally {
      setSaving(false);
    }
  }
  async function remove() {
    setSaving(true);
    const response = await fetch("/api/profile", {
      method: "DELETE",
      headers: { "x-player-token": token },
    }).catch(() => null);
    if (response?.ok) {
      forgetPlayer();
      location.replace("/");
      return;
    }
    setSaving(false);
    toast.show(t.errors.deleteFailed, { id: "profile-error" });
  }
  return {
    data,
    error,
    saving,
    save,
    remove,
    refresh,
  };
}
