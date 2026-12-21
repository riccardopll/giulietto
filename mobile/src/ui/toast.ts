import { useSyncExternalStore } from "react";

export type Toast = {
  id: string;
  message: string;
  action?: { label: string; onPress: () => void };
  until?: number;
  total?: number;
};

const HOLD_MS = 4500;
const ACTION_HOLD_MS = 9000;
let toasts: Toast[] = [];
const listeners = new Set<() => void>();
const timers = new Map<string, ReturnType<typeof setTimeout>>();

function publish(next: Toast[]) {
  toasts = next;
  for (const listener of listeners) listener();
}

export const toast = {
  show(
    message: string,
    {
      id = message,
      action,
      duration,
    }: Partial<Pick<Toast, "id" | "action">> & { duration?: number } = {},
  ) {
    clearTimeout(timers.get(id));
    const hold = duration ?? (action ? ACTION_HOLD_MS : HOLD_MS);
    const entry: Toast = {
      id,
      message,
      action,
      ...(duration ? { until: Date.now() + duration, total: duration } : {}),
    };
    publish([...toasts.filter((other) => other.id !== id), entry]);
    timers.set(
      id,
      setTimeout(() => toast.dismiss(id), hold),
    );
  },
  dismiss(id: string) {
    clearTimeout(timers.get(id));
    timers.delete(id);
    if (toasts.some((entry) => entry.id === id)) publish(toasts.filter((entry) => entry.id !== id));
  },
};

export function useToasts() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    () => toasts,
  );
}
