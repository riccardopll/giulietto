import { useMemo } from "react";
import { useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const STATUS_BAR = 20;
const WINDOW_BUTTONS = 48;

export type Metrics = ReturnType<typeof useMetrics>;

export function useInsets() {
  const { top, bottom } = useSafeAreaInsets();
  return { top: top < STATUS_BAR ? WINDOW_BUTTONS : top, bottom };
}

export function useMetrics() {
  const { width, height } = useWindowDimensions();
  const { top, bottom } = useInsets();
  return useMemo(() => {
    const s = Math.min(width / 402, height / 800);
    const column = Math.min(width - 40 * s, 362 * s);
    return {
      s,
      width,
      height,
      top,
      bottom: Math.max(bottom, 16 * s),
      column,
      left: (width - column) / 2,
    };
  }, [width, height, top, bottom]);
}
