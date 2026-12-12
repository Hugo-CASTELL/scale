import { parseNumber, weightRange, type Computation, type FieldError } from "../tdee/compute";
import type { TdeeState } from "../tdee/state";
import { lbToKg, type UnitSystem } from "../tdee/units";
import { FAT_PRESETS, KCAL_PER_G, MACRO_LIMITS, MIN_FAT_G_PER_KG, PROTEIN_PRESETS, type Macro } from "./constants";
import type { MacroSource, MacroState } from "./state";

/** The calculator's daily target and body weight, when its answers are complete. */
export interface CalculatorGoal {
  kcal: number;
  kg: number;
  unit: UnitSystem;
}

export function calculatorGoal(state: TdeeState, comp: Computation): CalculatorGoal | null {
  if (comp.maintenance === null || !comp.body) return null;
  return { kcal: comp.maintenance + comp.adjustment, kg: comp.body.kg, unit: state.unit };
}

export type MacroField = "kcal" | "weight" | "proteinPerKg" | "fatPct";

export interface MacroLine {
  grams: number;
  kcal: number;
  /** Share of the calorie goal, %. */
  pct: number;
}

export interface MacroComputation {
  errors: Partial<Record<MacroField, FieldError>>;
  /** Where the figures actually come from: the calculator only when it is complete. */
  from: MacroSource;
  calculator: CalculatorGoal | null;
  /** Unit used to show the body weight. */
  unit: UnitSystem;
  kcal: number | null;
  kg: number | null;
  proteinPerKg: number | null;
  fatPct: number | null;
  /** Protein, fat and carbs; null until the goal, the weight and the settings are valid. */
  split: Record<Macro, MacroLine> | null;
  warnings: {
    /** Protein and fat already use up the whole goal: no room left for carbs. */
    noCarbs: boolean;
    /** Fat under MIN_FAT_G_PER_KG. */
    lowFat: boolean;
  };
}

interface Range {
  min: number;
  max: number;
}

/** Empty input is "missing" without an error; bad input gets a range error. */
function check(raw: string, range: Range): { value: number | null; error?: FieldError } {
  if (raw.trim() === "") return { value: null };
  const n = parseNumber(raw);
  if (n === null || n < range.min || n > range.max) return { value: null, error: { kind: "range", min: range.min, max: range.max } };
  return { value: n };
}

export function computeMacros(s: MacroState, calculator: CalculatorGoal | null): MacroComputation {
  const errors: MacroComputation["errors"] = {};
  const take = (key: MacroField, c: { value: number | null; error?: FieldError }) => {
    if (c.error) errors[key] = c.error;
    return c.value;
  };

  const from: MacroSource = s.source === "calculator" && calculator ? "calculator" : "manual";
  let kcal: number | null;
  let kg: number | null;
  let unit: UnitSystem;
  if (from === "calculator" && calculator) {
    ({ kcal, kg, unit } = calculator);
  } else {
    unit = s.unit;
    kcal = take("kcal", check(s.kcal, MACRO_LIMITS.kcal));
    const weight = take("weight", check(s.weight, weightRange(s.unit)));
    kg = weight === null ? null : s.unit === "metric" ? weight : lbToKg(weight);
  }

  const proteinPerKg =
    s.proteinPreset === "custom" ? take("proteinPerKg", check(s.proteinPerKg, MACRO_LIMITS.proteinPerKg)) : PROTEIN_PRESETS[s.proteinPreset];
  const fatPct = s.fatPreset === "custom" ? take("fatPct", check(s.fatPct, MACRO_LIMITS.fatPct)) : FAT_PRESETS[s.fatPreset];

  let split: MacroComputation["split"] = null;
  const warnings = { noCarbs: false, lowFat: false };
  if (kcal !== null && kg !== null && proteinPerKg !== null && fatPct !== null) {
    const proteinKcal = proteinPerKg * kg * KCAL_PER_G.protein;
    const fatKcal = (kcal * fatPct) / 100;
    const rest = kcal - proteinKcal - fatKcal;
    const carbsKcal = Math.max(0, rest);
    const line = (energy: number, perGram: number): MacroLine => ({ grams: energy / perGram, kcal: energy, pct: (energy / kcal) * 100 });
    split = {
      protein: line(proteinKcal, KCAL_PER_G.protein),
      fat: line(fatKcal, KCAL_PER_G.fat),
      carbs: line(carbsKcal, KCAL_PER_G.carbs),
    };
    warnings.noCarbs = rest < 0;
    warnings.lowFat = split.fat.grams < MIN_FAT_G_PER_KG * kg;
  }

  return { errors, from, calculator, unit, kcal, kg, proteinPerKg, fatPct, split, warnings };
}
