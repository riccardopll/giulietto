import {
  Easing,
  FadeIn,
  FadeInDown,
  FadeInLeft,
  FadeInRight,
  FadeInUp,
  FadeOut,
  Keyframe,
  SlideInDown,
} from "react-native-reanimated";

const SHIFT = 14;
const SETTLE = Easing.out(Easing.back(1.1));

export function popIn(delay = 0) {
  return new Keyframe({
    0: { opacity: 0, transform: [{ scale: 0.86 }] },
    100: { opacity: 1, transform: [{ scale: 1 }], easing: Easing.out(Easing.back(1.8)) },
  })
    .delay(delay)
    .duration(320);
}

export function popOut() {
  return new Keyframe({
    0: { opacity: 1, transform: [{ scale: 1 }] },
    100: { opacity: 0, transform: [{ scale: 0.92 }] },
  }).duration(140);
}

export function riseIn(delay = 0) {
  return FadeInDown.delay(delay)
    .duration(340)
    .easing(SETTLE)
    .withInitialValues({ transform: [{ translateY: SHIFT }] });
}

export function dropIn(delay = 0) {
  return FadeInUp.delay(delay)
    .duration(340)
    .easing(SETTLE)
    .withInitialValues({ transform: [{ translateY: -SHIFT }] });
}

export function dropUp(delay = 0) {
  return SlideInDown.delay(delay)
    .duration(520)
    .easing(Easing.out(Easing.back(0.6)));
}

export function pageIn(forward: boolean) {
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
export const PRESS_OUT = { duration: 260, dampingRatio: 0.65 };
