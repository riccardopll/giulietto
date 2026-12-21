import { useEffect, useMemo, useState } from "react";
import { createDemo, type DemoOptions } from "../demo";
import { DevTools } from "../devtools";
import { createSceneQueue, type Scene } from "../match/scene";
import { Table } from "../match/table";
import { useBack } from "../ui/back";

function Play({
  options,
  spectators,
  onExit,
}: {
  options: DemoOptions;
  spectators: number;
  onExit: () => void;
}) {
  const [scene, setScene] = useState<Scene | null>(null);
  const [{ queue, demo }] = useState(() => {
    const queue = createSceneQueue(setScene);
    return { queue, demo: createDemo(queue.push, options) };
  });

  useEffect(() => {
    demo.start();
    return () => {
      demo.stop();
      queue.reset();
    };
  }, [demo, queue]);

  const shown = useMemo(
    () => scene && { ...scene, game: { ...scene.game, spectatorCount: spectators } },
    [scene, spectators],
  );

  if (!shown) return null;
  return (
    <Table
      scene={shown}
      rematch="Play again"
      onBid={demo.bid}
      onPlay={demo.play}
      onLeave={onExit}
      onHome={onExit}
      onRematch={() => {
        queue.reset();
        demo.start();
      }}
    />
  );
}

export function Demo({ onExit }: { onExit: () => void }) {
  const [options, setOptions] = useState<DemoOptions>({});
  const { spectators = 0, ...round } = options;
  useBack(onExit);
  return (
    <>
      <Play key={JSON.stringify(round)} options={round} spectators={spectators} onExit={onExit} />
      <DevTools options={options} onChange={setOptions} />
    </>
  );
}
