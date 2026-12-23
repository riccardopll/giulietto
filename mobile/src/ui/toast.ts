import { useSyncExternalStore } from "react";

export type Toast = { id: string; message: string };

const HOLD_MS = 4500;
let toasts: Toast[] = [];
const listeners = new Set<() => void>();
const timers = new Map<string, ReturnType<typeof setTimeout>>();

function publish(next: Toast[]) {
  toasts = next;
  for (const listener of listeners) listener();
}

export const toast = {
  show(message: string, { id = message }: { id?: string } = {}) {
    clearTimeout(timers.get(id));
    publish([...toasts.filter((other) => other.id !== id), { id, message }]);
    timers.set(
      id,
      setTimeout(() => toast.dismiss(id), HOLD_MS),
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
