import { useCallback } from "react";
import { AccessibilityInfo } from "react-native";
import { makeMutable, useFrameCallback, type FrameInfo } from "react-native-reanimated";

export const clock = makeMutable(0);
export const ambient = makeMutable(0);
export const calm = makeMutable(false);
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

export function useClock() {
  useFrameCallback(
    useCallback((frame: FrameInfo) => {
      "worklet";
      const step = (frame.timeSincePreviousFrame ?? 0) / 1000;
      clock.set(clock.get() + step);
      if (!calm.get()) ambient.set(ambient.get() + step);
    }, []),
  );
}
