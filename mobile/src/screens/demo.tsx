import { useEffect, useState } from "react";
import { createDemo, type DemoOptions } from "../demo";
import { DevTools } from "../devtools";
import { createSceneQueue, type Scene } from "../match/scene";
import { Table } from "../match/table";
import { useBack } from "../ui/back";

function Play({ options, onExit }: { options: DemoOptions; onExit: () => void }) {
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

  if (!scene) return null;
  return (
    <Table
      scene={scene}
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
  useBack(onExit);
  return (
    <>
      <Play key={JSON.stringify(options)} options={options} onExit={onExit} />
      <DevTools options={options} onChange={setOptions} />
    </>
  );
}
