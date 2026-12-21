import { useEffect, useRef } from "react";
import { BackHandler } from "react-native";

const handlers: (() => void)[] = [];

BackHandler.addEventListener("hardwareBackPress", () => {
  const top = handlers.at(-1);
  top?.();
  return !!top;
});

export function useBack(handler: () => void, active = true) {
  const latest = useRef(handler);
  useEffect(() => {
    latest.current = handler;
  });
  useEffect(() => {
    if (!active) return;
    const entry = () => latest.current();
    handlers.push(entry);
    return () => void handlers.splice(handlers.indexOf(entry), 1);
  }, [active]);
}
