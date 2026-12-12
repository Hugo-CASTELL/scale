import type { UnitSystem } from "../tdee/units";
import { FAT_PRESET_OPTIONS, PROTEIN_PRESET_OPTIONS, type FatPreset, type ProteinPreset } from "./constants";

/** Where the calorie goal and body weight come from: the TDEE calculator's answers, or typed in here. */
export type MacroSource = "calculator" | "manual";

/** Raw form state of the macros page and quiz. Numbers are strings so partial input survives typing. */
export interface MacroState {
  v: 1;
  source: MacroSource;
  /** Unit of the manual weight. */
  unit: UnitSystem;
  /** Manual calorie goal, kcal per day. */
  kcal: string;
  /** Manual body weight, in kg or lb depending on `unit`. */
  weight: string;
  proteinPreset: ProteinPreset;
  /** Grams per kg of body weight, used by the "custom" protein preset. */
  proteinPerKg: string;
  fatPreset: FatPreset;
  /** Share of calories from fat (%), used by the "custom" diet style. */
  fatPct: string;
}

export const DEFAULT_MACROS: MacroState = {
  v: 1,
  source: "calculator",
  unit: "metric",
  kcal: "",
  weight: "",
  proteinPreset: "active",
  proteinPerKg: "1.6",
  fatPreset: "balanced",
  fatPct: "30",
};

/** Merge stored JSON over defaults, dropping anything malformed. */
export function hydrateMacros(raw: unknown): MacroState {
  if (!raw || typeof raw !== "object" || (raw as { v?: unknown }).v !== 1) return DEFAULT_MACROS;
  const r = raw as Record<string, unknown>;
  const d = DEFAULT_MACROS;
  const str = (key: keyof MacroState, fallback: string) => (typeof r[key] === "string" ? (r[key] as string) : fallback);
  const oneOf = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
    allowed.includes(value as T) ? (value as T) : fallback;
  return {
    v: 1,
    source: oneOf(r.source, ["calculator", "manual"], d.source),
    unit: oneOf(r.unit, ["metric", "imperial"], d.unit),
    kcal: str("kcal", d.kcal),
    weight: str("weight", d.weight),
    proteinPreset: oneOf(r.proteinPreset, PROTEIN_PRESET_OPTIONS, d.proteinPreset),
    proteinPerKg: str("proteinPerKg", d.proteinPerKg),
    fatPreset: oneOf(r.fatPreset, FAT_PRESET_OPTIONS, d.fatPreset),
    fatPct: str("fatPct", d.fatPct),
  };
}
