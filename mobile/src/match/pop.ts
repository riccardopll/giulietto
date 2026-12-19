import { Easing, ZoomIn } from "react-native-reanimated";

export function popIn(delay = 0) {
  return ZoomIn.delay(delay)
    .duration(380)
    .easing(Easing.out(Easing.back(2.4)));
}
