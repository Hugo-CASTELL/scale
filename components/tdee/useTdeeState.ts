"use client";

import { useCallback, useSyncExternalStore } from "react";
import { DEFAULT_COMPARE, hydrateCompare, type CompareChange, type CompareState } from "@/lib/tdee/compare";
import { DEFAULT_STATE, hydrateState, type TdeeState } from "@/lib/tdee/state";
import type { UnitSystem } from "@/lib/tdee/units";

/** A JSON value persisted in localStorage (in memory when storage is blocked), shared across tabs. */
function createStore<T>(key: string, fallback: T, hydrate: (raw: unknown) => T) {
  const listeners = new Set<() => void>();
  let memory: string | null = null;
  let cache: { raw: string | null; value: T } | null = null;

  function read(): string | null {
    try {
      return window.localStorage.getItem(key) ?? memory;
    } catch {
      return memory; // Storage blocked (private mode, policies).
    }
  }

  function get(): T {
    const raw = read();
    if (cache && cache.raw === raw) return cache.value;
    let value = fallback;
    if (raw) {
      try {
        value = hydrate(JSON.parse(raw));
      } catch {
        value = fallback;
      }
    }
    cache = { raw, value };
    return value;
  }

  /** Writes without notifying, so several stores can change before one re-render. */
  function set(value: T) {
    const raw = JSON.stringify(value);
    memory = raw;
    try {
      window.localStorage.setItem(key, raw);
    } catch {
      /* ignore */
    }
  }

  function notify() {
    listeners.forEach((l) => l());
  }

  function subscribe(listener: () => void) {
    listeners.add(listener);
    const onStorage = (e: StorageEvent) => {
      if (e.key === key) listener();
    };
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", onStorage);
    };
  }

  /** Whether a value was ever saved (in this browser, or in memory this visit). */
  const hasSaved = () => read() !== null;

  return { get, set, notify, subscribe, hasSaved, getServer: () => fallback };
}

const stateStore = createStore("scale.tdee.v1", DEFAULT_STATE, hydrateState);
const compareStore = createStore("scale.tdee.compare.v1", DEFAULT_COMPARE, hydrateCompare);

/** Form state; server render and first paint use defaults. */
export function useTdeeState() {
  const state = useSyncExternalStore(stateStore.subscribe, stateStore.get, stateStore.getServer);
  const update = useCallback((updater: (prev: TdeeState) => TdeeState) => {
    stateStore.set(updater(stateStore.get()));
    stateStore.notify();
  }, []);
  return [state, update] as const;
}

/** Starts a first visit in the account's unit; once the form was used, its own unit wins. */
export function seedUnit(unit: UnitSystem) {
  if (stateStore.hasSaved()) return;
  stateStore.set({ ...stateStore.get(), unit });
  stateStore.notify();
}

/**
 * Saved states for comparison. `change` receives the live form state and returns the new
 * comparison, optionally with a new form state (when switching or deleting slots).
 */
export function useCompareState() {
  const compare = useSyncExternalStore(compareStore.subscribe, compareStore.get, compareStore.getServer);
  const change = useCallback((fn: (c: CompareState, current: TdeeState) => CompareState | CompareChange) => {
    const current = stateStore.get();
    const result = fn(compareStore.get(), current);
    const next = "compare" in result ? result : { compare: result, state: current };
    compareStore.set(next.compare);
    if (next.state !== current) stateStore.set(next.state);
    compareStore.notify();
    stateStore.notify();
  }, []);
  return [compare, change] as const;
}
