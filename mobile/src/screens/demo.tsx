import { useEffect, useMemo, useState } from "react";
import { advancePreview } from "../../../src/client/preview/games";
import { DEMO_YOU, demoGame, type DemoOptions } from "../demo";
import { DevTools } from "../devtools";

export { DevButton } from "../devtools";
import { loadBot } from "../match/bot";
import { createOffline } from "../match/offline";
import { createSceneQueue, type Scene } from "../match/scene";
import { Table } from "../match/table";
import { useBack } from "../ui/back";

function Play({
  options,
  spectators,
  offline,
  onExit,
  onReady,
}: {
  options: DemoOptions;
  spectators: number;
  offline: boolean;
  onExit: () => void;
  onReady: () => void;
}) {
  const [scene, setScene] = useState<Scene | null>(null);
  const [{ queue, offline: match }] = useState(() => {
    const queue = createSceneQueue(setScene);
    return {
      queue,
      offline: createOffline({
        you: DEMO_YOU,
        advance: (game) => advancePreview(game, loadBot()),
        emit: queue.push,
      }),
    };
  });

  useEffect(() => {
    match.start(demoGame(options));
    return () => {
      match.stop();
      queue.reset();
    };
  }, [match, queue, options]);

  const shown = useMemo(
    () => scene && { ...scene, game: { ...scene.game, spectatorCount: spectators } },
    [scene, spectators],
  );

  if (!shown) return null;
  return (
    <Table
      scene={shown}
      connection={offline ? "reconnecting" : ""}
      rematch="Play again"
      onReady={onReady}
      onBid={match.bid}
      onPlay={match.play}
      onLeave={onExit}
      onHome={onExit}
      onRematch={() => {
        match.stop();
        queue.reset();
        match.start(demoGame(options));
      }}
    />
  );
}

export function Demo({ onExit, onReady }: { onExit: () => void; onReady: () => void }) {
  const [options, setOptions] = useState<DemoOptions>({});
  const { spectators = 0, offline = false, ...round } = options;
  useBack(onExit);
  return (
    <>
      <Play
        key={JSON.stringify(round)}
        options={round}
        spectators={spectators}
        offline={offline}
        onExit={onExit}
        onReady={onReady}
      />
      <DevTools options={options} onChange={setOptions} />
    </>
  );
}
