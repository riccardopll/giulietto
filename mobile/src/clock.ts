import { useCallback } from "react";
import { makeMutable, useFrameCallback, type FrameInfo } from "react-native-reanimated";

export const clock = makeMutable(0);

export function useClock() {
  useFrameCallback(
    useCallback((frame: FrameInfo) => {
      "worklet";
      clock.set(clock.get() + (frame.timeSincePreviousFrame ?? 0) / 1000);
    }, []),
  );
}
