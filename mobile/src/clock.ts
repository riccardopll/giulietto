import { useCallback, useEffect } from "react";
import { AccessibilityInfo } from "react-native";
import {
  makeMutable,
  useDerivedValue,
  useFrameCallback,
  useSharedValue,
  type FrameInfo,
} from "react-native-reanimated";

export const clock = makeMutable(0);
export const ambient = makeMutable(0);
export const slow = makeMutable(0);
export const drift = makeMutable(0);
export const calm = makeMutable(false);
const SLOW_STEP = 0.03;
const BEAT = 2.4;
const PRESS = 1.5;
let still = false;

function settle(on: boolean) {
  still = on;
  calm.set(on);
}

void AccessibilityInfo.isReduceMotionEnabled().then(settle);
AccessibilityInfo.addEventListener("reduceMotionChanged", settle);

export function isCalm() {
  return still;
}

export function nudge(time: number) {
  "worklet";
  if (time < 0) return 0;
  const at = time % BEAT;
  if (at > PRESS) return 0;
  return Math.sin(at * Math.PI * 4) * Math.exp(-at * 3);
}

export function useNudge(delay: number) {
  const born = useSharedValue(Infinity);
  useEffect(() => {
    born.set(ambient.get() + delay);
  }, [born, delay]);
  return useDerivedValue(() => nudge(ambient.value - born.value));
}

export function useClock() {
  useFrameCallback(
    useCallback((frame: FrameInfo) => {
      "worklet";
      const step = (frame.timeSincePreviousFrame ?? 0) / 1000;
      clock.set(clock.get() + step);
      if (!calm.get()) ambient.set(ambient.get() + step);
      if (clock.get() - slow.get() < SLOW_STEP) return;
      slow.set(clock.get());
      drift.set(ambient.get());
    }, []),
  );
}
