"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { createStore } from "@/components/tdee/store";
import { useTdeeState } from "@/components/tdee/useTdeeState";
import { calculatorGoal, computeMacros } from "@/lib/macros/compute";
import { compute } from "@/lib/tdee/compute";
import { DEFAULT_MACROS, hydrateMacros, type MacroState } from "@/lib/macros/state";

const macroStore = createStore("scale.macros.v1", DEFAULT_MACROS, hydrateMacros);

/** Macro settings, kept in this browser; server render and first paint use defaults. */
export function useMacroState() {
  const state = useSyncExternalStore(macroStore.subscribe, macroStore.get, macroStore.getServer);
  const update = useCallback((updater: (prev: MacroState) => MacroState) => {
    macroStore.set(updater(macroStore.get()));
    macroStore.notify();
  }, []);
  return [state, update] as const;
}

/** Macro settings with their computation, fed by the calculator's answers when they are complete. */
export function useMacros() {
  const [state, update] = useMacroState();
  const [tdee] = useTdeeState();
  const calc = useMemo(() => calculatorGoal(tdee, compute(tdee)), [tdee]);
  const comp = useMemo(() => computeMacros(state, calc), [state, calc]);
  return { state, update, comp };
}

export type MacroUpdate = ReturnType<typeof useMacroState>[1];
