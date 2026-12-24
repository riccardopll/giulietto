import {
  Easing,
  makeMutable,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { ambient, isCalm } from "../clock";

const SEATS = 6;
const SHARDS = 8;
export const CROWN_MS = 1200;

export type Fx = ReturnType<typeof createFx>;

export function createFx() {
  const each = <T>(length: number, make: () => T) => Array.from({ length }, make);
  const values = {
    clock: ambient,
    shakeX: makeMutable(0),
    shakeY: makeMutable(0),
    hot: makeMutable(0),
    timer: makeMutable(0),
    timerSeat: makeMutable(-1),
    urgent: makeMutable(0),
    turn: each(SEATS, () => makeMutable(0)),
    out: each(SEATS, () => makeMutable(0)),
    bump: each(SEATS, () => makeMutable(0)),
    win: { seat: makeMutable(0), p: makeMutable(1) },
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
      if (isCalm()) return;
      const slot = values.burst[seat];
      slot.x.set(x);
      slot.y.set(y);
      slot.p.set(0);
      slot.p.set(withTiming(1, { duration: 300, easing: Easing.out(Easing.cubic) }));
    },
    streak(seat: number, fromX: number, fromY: number, toX: number, toY: number, ms: number) {
      if (isCalm()) return;
      const slot = values.trail[seat];
      const fly = { duration: ms, easing: Easing.bezier(0.3, 0, 0.2, 1) };
      slot.hx.set(fromX);
      slot.hy.set(fromY);
      slot.tx.set(fromX);
      slot.ty.set(fromY);
      slot.a.set(1);
      slot.hx.set(withTiming(toX, fly));
      slot.hy.set(withTiming(toY, fly));
      slot.tx.set(withDelay(120, withTiming(toX, fly)));
      slot.ty.set(withDelay(120, withTiming(toY, fly)));
      slot.a.set(withDelay(ms + 100, withTiming(0, { duration: 60 })));
    },
    poke(seat: number) {
      values.bump[seat].set(
        withSequence(
          withTiming(1, { duration: 70 }),
          withSpring(0, { duration: 380, dampingRatio: 0.4 }),
        ),
      );
    },
    crown(seat: number) {
      if (isCalm()) return;
      values.win.seat.set(seat);
      values.win.p.set(0);
      values.win.p.set(withTiming(1, { duration: CROWN_MS, easing: Easing.linear }));
    },
    shatter(x: number, y: number, size = 1) {
      if (isCalm()) return;
      const slot = values.shards[shard++ % SHARDS];
      slot.x.set(x);
      slot.y.set(y);
      slot.size.set(size);
      slot.p.set(0);
      slot.p.set(withTiming(1, { duration: 720, easing: Easing.linear }));
    },
    shake(power = 1) {
      if (isCalm()) return;
      const step = { duration: 42 };
      values.shakeX.set(
        withSequence(
          withTiming(7 * power, step),
          withTiming(-6 * power, step),
          withTiming(4 * power, step),
          withTiming(-2 * power, step),
          withTiming(0, step),
        ),
      );
      values.shakeY.set(
        withSequence(
          withTiming(-5 * power, step),
          withTiming(5 * power, step),
          withTiming(-3 * power, step),
          withTiming(2 * power, step),
          withTiming(0, step),
        ),
      );
    },
  };
}
