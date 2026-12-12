"use client";

import { useCallback, useSyncExternalStore } from "react";
import { createStore } from "./store";
import { DEFAULT_COMPARE, hydrateCompare, type CompareChange, type CompareState } from "@/lib/tdee/compare";
import { DEFAULT_STATE, hydrateState, type TdeeState } from "@/lib/tdee/state";
import type { UnitSystem } from "@/lib/tdee/units";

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
