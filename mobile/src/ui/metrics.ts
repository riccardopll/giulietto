import { useMemo } from "react";
import { useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export type Metrics = ReturnType<typeof useMetrics>;

export function useMetrics() {
  const { width, height } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  return useMemo(() => {
    const s = Math.min(width / 402, height / 800);
    const column = Math.min(width - 40 * s, 362 * s);
    return {
      s,
      width,
      height,
      top: Math.max(top, 16 * s),
      bottom: Math.max(bottom, 16 * s),
      column,
      left: (width - column) / 2,
    };
  }, [width, height, top, bottom]);
}
