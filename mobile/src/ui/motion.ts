import { Easing, FadeIn, FadeInDown, FadeInUp, FadeOut, ZoomOut } from "react-native-reanimated";

export { popIn } from "../match/pop";

const BACK = Easing.out(Easing.back(1.7));

export function riseIn(delay = 0) {
  return FadeInDown.delay(delay).duration(340).easing(BACK);
}

export function dropIn(delay = 0) {
  return FadeInUp.delay(delay).duration(340).easing(BACK);
}

export function fadeIn(delay = 0) {
  return FadeIn.delay(delay).duration(200);
}

export const popOut = ZoomOut.duration(140);
export const fadeOut = FadeOut.duration(140);
export const PRESS_IN = { duration: 50 };
export const PRESS_OUT = { duration: 260, dampingRatio: 0.5 };
