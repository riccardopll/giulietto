import {
  Easing,
  makeMutable,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";

const SEATS = 6;
const SHARDS = 5;

export type Fx = ReturnType<typeof createFx>;

export function createFx() {
  const each = <T>(length: number, make: () => T) => Array.from({ length }, make);
  const values = {
    clock: makeMutable(0),
    shakeX: makeMutable(0),
    shakeY: makeMutable(0),
    hot: makeMutable(0),
    thump: makeMutable(0),
    timer: makeMutable(0),
    turn: each(SEATS, () => makeMutable(0)),
    bump: each(SEATS, () => makeMutable(0)),
    win: each(SEATS, () => makeMutable(1)),
    burst: each(SEATS, () => ({ x: makeMutable(0), y: makeMutable(0), p: makeMutable(1) })),
    trail: each(SEATS, () => ({
      hx: makeMutable(0),
      hy: makeMutable(0),
      tx: makeMutable(0),
      ty: makeMutable(0),
      a: makeMutable(0),
    })),
    shards: each(SHARDS, () => ({
      x: makeMutable(0),
      y: makeMutable(0),
      p: makeMutable(1),
      size: makeMutable(1),
    })),
  };
  let shard = 0;

  return {
    ...values,
    land(seat: number, x: number, y: number) {
      const slot = values.burst[seat];
      slot.x.value = x;
      slot.y.value = y;
      slot.p.value = 0;
      slot.p.value = withTiming(1, { duration: 460, easing: Easing.out(Easing.cubic) });
      values.thump.value = withSequence(
        withTiming(1, { duration: 60 }),
        withSpring(0, { duration: 420, dampingRatio: 0.45 }),
      );
    },
    streak(seat: number, fromX: number, fromY: number, toX: number, toY: number, ms: number) {
      const slot = values.trail[seat];
      const fly = { duration: ms, easing: Easing.bezier(0.3, 0, 0.2, 1) };
      slot.hx.value = fromX;
      slot.hy.value = fromY;
      slot.tx.value = fromX;
      slot.ty.value = fromY;
      slot.a.value = 1;
      slot.hx.value = withTiming(toX, fly);
      slot.hy.value = withTiming(toY, fly);
      slot.tx.value = withDelay(120, withTiming(toX, fly));
      slot.ty.value = withDelay(120, withTiming(toY, fly));
      slot.a.value = withDelay(ms + 100, withTiming(0, { duration: 60 }));
    },
    poke(seat: number) {
      values.bump[seat].value = withSequence(
        withTiming(1, { duration: 70 }),
        withSpring(0, { duration: 380, dampingRatio: 0.4 }),
      );
    },
    crown(seat: number) {
      values.win[seat].value = 0;
      values.win[seat].value = withTiming(1, { duration: 900, easing: Easing.out(Easing.quad) });
    },
    shatter(x: number, y: number, size = 1) {
      const slot = values.shards[shard++ % SHARDS];
      slot.x.value = x;
      slot.y.value = y;
      slot.size.value = size;
      slot.p.value = 0;
      slot.p.value = withTiming(1, { duration: 720, easing: Easing.linear });
    },
    shake(power = 1) {
      const step = { duration: 42 };
      values.shakeX.value = withSequence(
        withTiming(7 * power, step),
        withTiming(-6 * power, step),
        withTiming(4 * power, step),
        withTiming(-2 * power, step),
        withTiming(0, step),
      );
      values.shakeY.value = withSequence(
        withTiming(-5 * power, step),
        withTiming(5 * power, step),
        withTiming(-3 * power, step),
        withTiming(2 * power, step),
        withTiming(0, step),
      );
    },
  };
}
