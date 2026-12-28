import { useEffect, useState } from "react";
import { findPlayer, type GameView } from "../../../src/shared/game";
import { createSceneQueue, type Scene } from "../match/scene";
import { Table } from "../match/table";
import { session, useSession } from "../session/store";
import { useBack } from "../ui/back";
import type { Metrics } from "../ui/metrics";
import { LeaveSheet } from "./leave";

export function Match({ m, code, onReady }: { m: Metrics; code: string; onReady: () => void }) {
  const { connection, game: live } = useSession();
  const [scene, setScene] = useState<Scene | null>(null);
  const [queue] = useState(() => createSceneQueue(setScene));
  const [leaving, setLeaving] = useState(false);
  const [lapsed, setLapsed] = useState("");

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
  const goHome = () => void session.act({ action: "leave" });
  useBack(() => (scene?.stage === "finale" ? goHome() : setLeaving(true)));
  const arrived = scene?.at ?? 0;
  const offer = game?.phase === "finished" ? game.rematch : undefined;
  const invite = offer && offer.by !== game?.you && offer.code !== lapsed ? offer : undefined;
  const until = game && invite ? arrived + invite.expiresAt - game.serverTime : 0;
  const target = invite?.code ?? "";

  useEffect(() => {
    if (!target) return;
    const timer = setTimeout(() => setLapsed(target), Math.max(0, until - Date.now()));
    return () => clearTimeout(timer);
  }, [target, until]);

  if (!scene || !game) return null;
  const me = findPlayer(game, game.you);
  const seated = game.phase === "finished" && !!me && !me.forfeited;

  return (
    <>
      <Table
        scene={scene}
        connection={connection}
        onReady={onReady}
        talk={{ live: live ?? game, onSend: (emote) => void session.emote(emote) }}
        invite={invite && { by: invite.by, until }}
        onBid={(bid) => session.act({ action: "bid", bid })}
        onPlay={(card, mode) => session.act({ action: "play", card, ...(mode ? { mode } : {}) })}
        onLeave={() => setLeaving(true)}
        onHome={goHome}
        onRematch={
          seated ? () => void (invite ? session.moveTo(invite.code) : session.rematch()) : undefined
        }
      />
      {leaving && <LeaveSheet m={m} game={game} onClose={() => setLeaving(false)} />}
    </>
  );
}
