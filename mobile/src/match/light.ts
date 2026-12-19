import {
  makeMutable,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";

export const room = { width: makeMutable(402), lampX: makeMutable(201), lampY: makeMutable(373) };
export const spot = { x: makeMutable(201), y: makeMutable(373), amount: makeMutable(0) };
export const thud = { x: makeMutable(0), y: makeMutable(0), amount: makeMutable(0) };
export const clock = makeMutable(0);

export function lightAt(x: number, y: number, lampX: number, lampY: number, width: number) {
  "worklet";
  const dx = (x - lampX) / (width * 0.86);
  const dy = (y - lampY) / (width * (y > lampY ? 1.5 : 0.98));
  return Math.exp(-(dx * dx + dy * dy) * 1.9) * 0.95 + 0.085;
}

export function shadeAt(x: number, y: number) {
  "worklet";
  const light = lightAt(x, y, room.lampX.value, room.lampY.value, room.width.value);
  return Math.min(0.72, Math.max(0, 0.9 - light * 1.25) * 0.8);
}

export function jolt(x: number, y: number) {
  "worklet";
  const amount = thud.amount.value;
  if (amount === 0) return { x: 0, y: 0, hop: 0 };
  const dx = x - thud.x.value;
  const dy = y - thud.y.value;
  const distance = Math.sqrt(dx * dx + dy * dy) + 1;
  const reach = distance / 120;
  const hop = distance < 8 ? 0 : amount / (1 + reach * reach);
  return { x: (dx / distance) * hop * 2.4, y: (dy / distance) * hop * 2.4, hop };
}

export function strike(x: number, y: number, strength: number, delay: number) {
  thud.x.value = withDelay(delay, withTiming(x, { duration: 0 }));
  thud.y.value = withDelay(delay, withTiming(y, { duration: 0 }));
  thud.amount.value = withDelay(
    delay,
    withSequence(
      withTiming(strength, { duration: 40 }),
      withSpring(0, { mass: 0.5, stiffness: 420, damping: 9 }),
    ),
  );
}
