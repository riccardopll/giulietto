import { useEffect, useState } from "react";
import { loadBot } from "../match/bot";
import { advanceLesson, lessonFor, lessonGame, YOU } from "../match/lesson";
import { createOffline } from "../match/offline";
import { createSceneQueue, type Scene } from "../match/scene";
import { Table } from "../match/table";
import type { GameView } from "../../../src/shared/game";
import { t } from "../strings";
import { useBack } from "../ui/back";

const COACH = "Bender";

export function Tutorial({ onExit, onReady }: { onExit: () => void; onReady: () => void }) {
  const [scene, setScene] = useState<Scene | null>(null);
  const [read, setRead] = useState(0);
  const [{ queue, offline, next }] = useState(() => {
    let read = 0;
    const bot = loadBot();
    const queue = createSceneQueue(setScene);
    const waits = (game: GameView) => !!lessonFor(game, read)?.waits;
    const offline = createOffline({
      you: YOU,
      advance: (game) => advanceLesson(game, bot),
      hold: waits,
      emit: (game) =>
        queue.push({
          ...game,
          deadline: game.phase === "results" && !waits(game) ? game.deadline : 0,
        }),
    });
    const next = () => {
      read++;
      setRead(read);
      offline.resume();
    };
    return { queue, offline, next };
  });
  useBack(onExit);

  useEffect(() => {
    offline.start(lessonGame(t.you, COACH, Date.now()));
    return () => {
      offline.stop();
      queue.reset();
    };
  }, [offline, queue]);

  if (!scene) return null;
  return (
    <Table
      scene={scene}
      coach={{
        lesson: lessonFor(scene.game, read),
        onNext: next,
      }}
      onReady={onReady}
      onBid={offline.bid}
      onPlay={offline.play}
      onLeave={onExit}
      onHome={onExit}
    />
  );
}
