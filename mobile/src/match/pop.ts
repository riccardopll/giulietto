import { Easing, ZoomIn, ZoomOut } from "react-native-reanimated";

export function popIn(delay = 0) {
  return ZoomIn.delay(delay)
    .duration(380)
    .easing(Easing.out(Easing.back(2.4)));
}

export function popOut(duration = 140) {
  return ZoomOut.duration(duration);
}

export function zoom(by: number) {
  "worklet";
  return [{ scaleX: by }, { scaleY: by }] as const;
}
