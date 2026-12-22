import {
  Easing,
  FadeIn,
  FadeInDown,
  FadeInLeft,
  FadeInRight,
  FadeInUp,
  FadeOut,
  SlideInDown,
} from "react-native-reanimated";

import { isCalm } from "../clock";

export { popIn, popOut } from "../match/pop";

const BACK = Easing.out(Easing.back(1.7));

export function riseIn(delay = 0) {
  if (isCalm()) return fadeIn(delay);
  return FadeInDown.delay(delay).duration(340).easing(BACK);
}

export function dropIn(delay = 0) {
  if (isCalm()) return fadeIn(delay);
  return FadeInUp.delay(delay).duration(340).easing(BACK);
}

export function dropUp(delay = 0) {
  if (isCalm()) return undefined;
  return SlideInDown.delay(delay)
    .duration(520)
    .easing(Easing.out(Easing.back(1.1)));
}

export function pageIn(forward: boolean) {
  if (isCalm()) return fadeIn();
  return (forward ? FadeInRight : FadeInLeft).duration(240).easing(Easing.out(Easing.cubic));
}

export function fadeIn(delay = 0) {
  return FadeIn.delay(delay).duration(200);
}

export function afterPaint(run: () => void) {
  let frame = requestAnimationFrame(() => {
    frame = requestAnimationFrame(run);
  });
  return () => cancelAnimationFrame(frame);
}

export const fadeOut = FadeOut.duration(140);
export const PRESS_IN = { duration: 50 };
export const PRESS_OUT = { duration: 260, dampingRatio: 0.5 };
