import { useEffect, useState } from "react";
import type { GameView } from "../shared/game";

export function useCountdown(
  { deadline, serverTime }: Pick<GameView, "deadline" | "serverTime">,
  total: number,
  frozen = false,
) {
  const [clock, setClock] = useState({ deadline, serverTime, elapsed: 0 });
  if (clock.deadline !== deadline || clock.serverTime !== serverTime)
    setClock({ deadline, serverTime, elapsed: 0 });
  useEffect(() => {
    if (frozen) return;
    const received = Date.now();
    const timer = setInterval(
      () => setClock((current) => ({ ...current, elapsed: Date.now() - received })),
      50,
    );
    return () => clearInterval(timer);
  }, [frozen, deadline, serverTime]);
  return Math.max(0, Math.min(total, clock.deadline - clock.serverTime - clock.elapsed));
}
