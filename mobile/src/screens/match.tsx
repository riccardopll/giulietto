import { useEffect, useState } from "react";
import { findPlayer, type GameView } from "../../../src/shared/game";
import { createSceneQueue, type Scene } from "../match/scene";
import { Table } from "../match/table";
import { session, useSession } from "../session/store";
import { t } from "../strings";
import { useBack } from "../ui/back";
import type { Metrics } from "../ui/metrics";
import { toast } from "../ui/toast";
import { LeaveSheet } from "./leave";

const INVITE = "rematch-invite";

export function Match({ m, code, onReady }: { m: Metrics; code: string; onReady: () => void }) {
  const { busy, connection } = useSession();
  const [scene, setScene] = useState<Scene | null>(null);
  const [queue] = useState(() => createSceneQueue(setScene));
  const [leaving, setLeaving] = useState(false);
  const [lapsed, setLapsed] = useState("");
  useBack(() => setLeaving(true));

  useEffect(() => {
    const feed = (game: GameView, at: number) => {
      if (game.code === code && game.phase !== "lobby") queue.push(game, at);
    };
    const now = session.getState();
    if (now.game) feed(now.game, now.at);
    const stop = session.watch(feed);
    return () => {
      stop();
      queue.reset();
    };
  }, [queue, code]);

  const game = scene?.game;
  const arrived = scene?.at ?? 0;
  const offer = game?.phase === "finished" ? game.rematch : undefined;
  const invite = offer && offer.by !== game?.you && offer.code !== lapsed ? offer : undefined;
  const inviter = (game && invite && findPlayer(game, invite.by)?.name) || "";
  const left = game && invite ? invite.expiresAt - game.serverTime : 0;
  const target = invite?.code ?? "";

  useEffect(() => {
    if (!target) return;
    const remaining = Math.max(0, left - (Date.now() - arrived));
    if (remaining)
      toast.show(t.table.rematchWith(inviter), {
        id: INVITE,
        duration: remaining,
        action: { label: t.join, onPress: () => void session.moveTo(target) },
      });
    const timer = setTimeout(() => setLapsed(target), remaining);
    return () => {
      clearTimeout(timer);
      toast.dismiss(INVITE);
    };
  }, [target, inviter, left, arrived]);

  if (!scene || !game) return null;
  const me = findPlayer(game, game.you);
  const seated = game.phase === "finished" && !!me && !me.forfeited;

  return (
    <>
      <Table
        scene={scene}
        connection={connection}
        busy={busy}
        onReady={onReady}
        rematch={invite ? t.table.rematchJoin : t.results.rematch}
        onBid={(bid) => session.act({ action: "bid", bid })}
        onPlay={(card, mode) => session.act({ action: "play", card, ...(mode ? { mode } : {}) })}
        onLeave={() => setLeaving(true)}
        onHome={() => void session.act({ action: "leave" })}
        onRematch={
          seated ? () => void (invite ? session.moveTo(invite.code) : session.rematch()) : undefined
        }
      />
      {leaving && <LeaveSheet m={m} game={game} busy={busy} onClose={() => setLeaving(false)} />}
    </>
  );
}
