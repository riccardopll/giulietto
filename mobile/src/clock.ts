import { useCallback, useEffect } from "react";
import {
  makeMutable,
  useDerivedValue,
  useFrameCallback,
  useSharedValue,
  type FrameInfo,
} from "react-native-reanimated";

export const clock = makeMutable(0);
export const slow = makeMutable(0);
const SLOW_STEP = 0.03;
const BEAT = 2.4;
const PRESS = 1.5;
const SWEEP = 1.1;

function nudge(time: number) {
  "worklet";
  if (time < 0) return 0;
  const at = time % BEAT;
  if (at > PRESS) return 0;
  return Math.sin(at * Math.PI * 4) * Math.exp(-at * 3);
}

function sweep(time: number) {
  "worklet";
  return time < 0 ? 0 : Math.min(1, (time % BEAT) / SWEEP);
}

function useBorn(delay: number) {
  const born = useSharedValue(Infinity);
  useEffect(() => {
    born.set(clock.get() + delay);
  }, [born, delay]);
  return born;
}

export function useNudge(delay: number) {
  const born = useBorn(delay);
  return useDerivedValue(() => nudge(clock.value - born.value));
}

export function useSweep(delay: number) {
  const born = useBorn(delay);
  return useDerivedValue(() => sweep(clock.value - born.value));
}

export function useClock() {
  useFrameCallback(
    useCallback((frame: FrameInfo) => {
      "worklet";
      const step = (frame.timeSincePreviousFrame ?? 0) / 1000;
      clock.set(clock.get() + step);
      if (clock.get() - slow.get() < SLOW_STEP) return;
      slow.set(clock.get());
    }, []),
  );
}
