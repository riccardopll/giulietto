import { useEffect, useRef, useState } from "react";

export function useStable<A extends unknown[]>(handler: (...args: A) => void) {
  const latest = useRef(handler);
  useEffect(() => {
    latest.current = handler;
  });
  const [stable] = useState(
    () =>
      (...args: A) =>
        latest.current(...args),
  );
  return stable;
}
