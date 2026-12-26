import { Easing, FadeIn, FadeOut, ZoomIn, ZoomOut } from "react-native-reanimated";
import { isCalm } from "../clock";

export function popIn(delay = 0) {
  if (isCalm()) return FadeIn.delay(delay).duration(200);
  return ZoomIn.delay(delay)
    .duration(380)
    .easing(Easing.out(Easing.back(2.4)));
}

export function popOut(duration = 140) {
  return (isCalm() ? FadeOut : ZoomOut).duration(duration);
}

export function zoom(by: number) {
  "worklet";
  return [{ scaleX: by }, { scaleY: by }] as const;
}
