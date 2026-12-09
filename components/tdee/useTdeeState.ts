"use client";

import { useCallback, useSyncExternalStore } from "react";
import { DEFAULT_STATE, hydrateState, type TdeeState } from "@/lib/tdee/state";

const KEY = "scale.tdee.v1";
const listeners = new Set<() => void>();
let memory: string | null = null;
let cache: { raw: string | null; value: TdeeState } | null = null;

function read(): string | null {
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return memory; // Storage blocked (private mode, policies): keep state in memory.
  }
}

function write(raw: string) {
  memory = raw;
  try {
    window.localStorage.setItem(KEY, raw);
  } catch {
    /* ignore */
  }
}

function getSnapshot(): TdeeState {
  const raw = read() ?? memory;
  if (cache && cache.raw === raw) return cache.value;
  let value = DEFAULT_STATE;
  if (raw) {
    try {
      value = hydrateState(JSON.parse(raw));
    } catch {
      value = DEFAULT_STATE;
    }
  }
  cache = { raw, value };
  return value;
}

const getServerSnapshot = () => DEFAULT_STATE;

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** Form state persisted in localStorage; server render and first paint use defaults. */
export function useTdeeState() {
  const state = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const update = useCallback((updater: (prev: TdeeState) => TdeeState) => {
    write(JSON.stringify(updater(getSnapshot())));
    listeners.forEach((l) => l());
  }, []);
  return [state, update] as const;
}
