"use client";

import { useCallback, useSyncExternalStore } from "react";
import { createStore } from "@/components/tdee/store";
import { isUnitSystem, type UnitSystem } from "@/lib/tdee/units";

/** A signed-out visitor's kg/lb choice, kept on this device. Signed-in users keep theirs on the account. */
const unitStore = createStore<UnitSystem | null>("scale.unit.v1", null, (raw) => (isUnitSystem(raw) ? raw : null));

export function useDeviceUnit() {
  const unit = useSyncExternalStore(unitStore.subscribe, unitStore.get, unitStore.getServer);
  const setUnit = useCallback((next: UnitSystem) => {
    unitStore.set(next);
    unitStore.notify();
  }, []);
  return [unit, setUnit] as const;
}
