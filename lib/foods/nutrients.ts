/**
 * Nutrition values, shared by the server and the client. Foods carry their values per 100 g or
 * 100 ml (`basis`); a portion is scaled from them. Null always means "unknown", never zero, and
 * stays null through every calculation so the UI can tell the two apart.
 */

/** Main values, stored as columns. Energy in kcal, everything else in grams. */
export const CORE_NUTRIENTS = ["kcal", "protein", "carbs", "fat", "fiber", "sugars", "saturatedFat", "sodium", "salt"] as const;
export type CoreNutrient = (typeof CORE_NUTRIENTS)[number];

/** The four values the diary adds up. */
export const MACROS = ["kcal", "protein", "carbs", "fat"] as const;
export type Macro = (typeof MACROS)[number];

/**
 * Vitamins, minerals and other details kept when the source has them, by our key, with the Open
 * Food Facts key they come from. Values are stored in grams; `unit` is how they are shown.
 */
export const MICRO_NUTRIENTS = {
  transFat: { off: "trans-fat", unit: "g" },
  monounsaturatedFat: { off: "monounsaturated-fat", unit: "g" },
  polyunsaturatedFat: { off: "polyunsaturated-fat", unit: "g" },
  cholesterol: { off: "cholesterol", unit: "mg" },
  vitaminA: { off: "vitamin-a", unit: "µg" },
  vitaminD: { off: "vitamin-d", unit: "µg" },
  vitaminE: { off: "vitamin-e", unit: "mg" },
  vitaminK: { off: "vitamin-k", unit: "µg" },
  vitaminC: { off: "vitamin-c", unit: "mg" },
  vitaminB1: { off: "vitamin-b1", unit: "mg" },
  vitaminB2: { off: "vitamin-b2", unit: "mg" },
  vitaminB3: { off: "vitamin-pp", unit: "mg" },
  vitaminB5: { off: "pantothenic-acid", unit: "mg" },
  vitaminB6: { off: "vitamin-b6", unit: "mg" },
  vitaminB9: { off: "vitamin-b9", unit: "µg" },
  vitaminB12: { off: "vitamin-b12", unit: "µg" },
  biotin: { off: "biotin", unit: "µg" },
  calcium: { off: "calcium", unit: "mg" },
  iron: { off: "iron", unit: "mg" },
  magnesium: { off: "magnesium", unit: "mg" },
  phosphorus: { off: "phosphorus", unit: "mg" },
  potassium: { off: "potassium", unit: "mg" },
  zinc: { off: "zinc", unit: "mg" },
  copper: { off: "copper", unit: "mg" },
  manganese: { off: "manganese", unit: "mg" },
  selenium: { off: "selenium", unit: "µg" },
  iodine: { off: "iodine", unit: "µg" },
  chloride: { off: "chloride", unit: "mg" },
  fluoride: { off: "fluoride", unit: "mg" },
  chromium: { off: "chromium", unit: "µg" },
  molybdenum: { off: "molybdenum", unit: "µg" },
  caffeine: { off: "caffeine", unit: "mg" },
} as const satisfies Record<string, { off: string; unit: MicroUnit }>;
export type MicroNutrient = keyof typeof MICRO_NUTRIENTS;
export type MicroUnit = "g" | "mg" | "µg";
export const MICRO_KEYS = Object.keys(MICRO_NUTRIENTS) as MicroNutrient[];

/** Grams, by display unit. */
const UNIT_GRAMS: Record<MicroUnit, number> = { g: 1, mg: 1e-3, "µg": 1e-6 };

/** A food's (or a portion's) values. Micros hold only the values the source has (grams). */
export type NutrientProfile = Record<CoreNutrient, number | null> & { micros: Partial<Record<MicroNutrient, number>> };

export type Basis = "g" | "ml";
/** How a quantity is entered: in the basis unit, or as servings. */
export type PortionUnit = Basis | "serving";

export const emptyProfile = (): NutrientProfile => ({
  kcal: null,
  protein: null,
  carbs: null,
  fat: null,
  fiber: null,
  sugars: null,
  saturatedFat: null,
  sodium: null,
  salt: null,
  micros: {},
});

const round = (value: number, digits: number) => {
  const f = 10 ** digits;
  return Math.round(value * f) / f;
};

/** The values of `amount` g/ml of a food given per 100: nulls stay null. */
export function scaleProfile(per100: NutrientProfile, amount: number): NutrientProfile {
  const k = amount / 100;
  const out = emptyProfile();
  for (const key of CORE_NUTRIENTS) {
    const v = per100[key];
    out[key] = v === null ? null : round(v * k, key === "kcal" ? 1 : 3);
  }
  for (const key of MICRO_KEYS) {
    const v = per100.micros[key];
    if (v !== undefined) out.micros[key] = v * k;
  }
  return out;
}

/** The g/ml a quantity stands for, or null when it can't be resolved (servings of unknown size). */
export function resolveAmount(quantity: number, unit: PortionUnit, servingSize: number | null): number | null {
  if (!(quantity > 0) || !Number.isFinite(quantity)) return null;
  if (unit === "serving") return servingSize && servingSize > 0 ? round(quantity * servingSize, 3) : null;
  return round(quantity, 3);
}

/** The units a food can be logged in: its basis, plus servings when their size is known. */
export function portionUnits(basis: Basis, servingSize: number | null): PortionUnit[] {
  return servingSize && servingSize > 0 ? [basis, "serving"] : [basis];
}

/** A micro value (grams) in its display unit. */
export function microInUnit(key: MicroNutrient, grams: number): { value: number; unit: MicroUnit } {
  const unit = MICRO_NUTRIENTS[key].unit;
  return { value: grams / UNIT_GRAMS[unit], unit };
}

/** Reads a stored profile back (a JSON snapshot), dropping anything malformed. */
export function hydrateProfile(raw: unknown): NutrientProfile {
  const out = emptyProfile();
  if (!raw || typeof raw !== "object") return out;
  const obj = raw as Record<string, unknown>;
  for (const key of CORE_NUTRIENTS) {
    const v = obj[key];
    out[key] = typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null;
  }
  const micros = obj.micros;
  if (micros && typeof micros === "object") {
    for (const key of MICRO_KEYS) {
      const v = (micros as Record<string, unknown>)[key];
      if (typeof v === "number" && Number.isFinite(v) && v >= 0) out.micros[key] = v;
    }
  }
  return out;
}

export type MacroTotals = Record<Macro, number | null>;

export const emptyTotals = (): MacroTotals => ({ kcal: null, protein: null, carbs: null, fat: null });

/**
 * Adds macro totals up. A value stays null only when no item has it: unknown values don't count,
 * but they don't erase the known ones either. `partial` tells whether any item lacked a value.
 */
export function sumTotals(items: readonly MacroTotals[]): MacroTotals & { partial: Record<Macro, boolean> } {
  const out = { ...emptyTotals(), partial: { kcal: false, protein: false, carbs: false, fat: false } };
  for (const item of items) {
    for (const key of MACROS) {
      const v = item[key];
      if (v === null) out.partial[key] = true;
      else out[key] = round((out[key] ?? 0) + v, 3);
    }
  }
  for (const key of MACROS) if (out[key] === null) out.partial[key] = false;
  return out;
}
