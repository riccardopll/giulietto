import { useEffect, useMemo, useState } from "react";
import { advancePreview } from "../../../src/client/preview/games";
import { DEMO_YOU, demoGame, type DemoOptions } from "../demo";
import { DevTools } from "../devtools";

export { DevButton } from "../devtools";
import { loadBot } from "../match/bot";
import { createOffline } from "../match/offline";
import { createSceneQueue, type Scene } from "../match/scene";
import { Table } from "../match/table";
import { FEEL, type Feel } from "../match/tuning";
import { useBack } from "../ui/back";

function Play({
  options,
  spectators,
  offline,
  feel,
  onExit,
  onReady,
}: {
  options: DemoOptions;
  spectators: number;
  offline: boolean;
  feel: Feel;
  onExit: () => void;
  onReady: () => void;
}) {
  const [scene, setScene] = useState<Scene | null>(null);
  const [setup] = useState(options);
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
    match.start(demoGame(setup));
    return () => {
      match.stop();
      queue.reset();
    };
  }, [match, queue, setup]);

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
      feel={feel}
      onReady={onReady}
      onBid={match.bid}
      onPlay={match.play}
      onLeave={onExit}
      onHome={onExit}
      onRematch={() => {
        match.stop();
        queue.reset();
        match.start(demoGame(setup));
      }}
    />
  );
}

export function Demo({ onExit, onReady }: { onExit: () => void; onReady: () => void }) {
  const [options, setOptions] = useState<DemoOptions>({});
  const { spectators = 0, offline = false, feel = FEEL, ...round } = options;
  useBack(onExit);
  return (
    <>
      <Play
        key={JSON.stringify(round)}
        options={round}
        spectators={spectators}
        offline={offline}
        feel={feel}
        onExit={onExit}
        onReady={onReady}
      />
      <DevTools options={options} onChange={setOptions} />
    </>
  );
}
