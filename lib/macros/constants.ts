/** Energy per gram (Atwater factors). */
export const KCAL_PER_G = { protein: 4, fat: 9, carbs: 4 } as const;

export const MACROS = ["protein", "fat", "carbs"] as const;
export type Macro = (typeof MACROS)[number];

/**
 * Protein presets, in grams per kg of body weight per day. 1.2 is a little above the RDA (0.8),
 * 1.6 covers most active people, and 1.8–2.2 supports building or keeping muscle while lifting.
 */
export const PROTEIN_PRESETS = {
  baseline: 1.2,
  active: 1.6,
  strength: 1.8,
  cutLifting: 2.2,
} as const;
export type ProteinPresetId = keyof typeof PROTEIN_PRESETS;
export const PROTEIN_PRESET_IDS = Object.keys(PROTEIN_PRESETS) as ProteinPresetId[];
export type ProteinPreset = ProteinPresetId | "custom";
export const PROTEIN_PRESET_OPTIONS: ProteinPreset[] = [...PROTEIN_PRESET_IDS, "custom"];

/**
 * Macros are given out in priority order: protein first, then fat, then carbs with what is left.
 * Protein and fat are essential (the body can't make some amino and fatty acids); carbs are not.
 */
export const MACRO_PRIORITY = ["protein", "fat", "carbs"] as const satisfies readonly Macro[];

/** How fat is set: grams per kg of body weight (the default), or a share of calories. */
export const FAT_BY = ["perKg", "percent"] as const;
export type FatBy = (typeof FAT_BY)[number];

/** Fat presets in grams per kg of body weight per day; about 1 g/kg suits most people. */
export const FAT_KG_PRESETS = {
  lower: 0.7,
  balanced: 1,
  higher: 1.3,
} as const;
export type FatKgPresetId = keyof typeof FAT_KG_PRESETS;
export const FAT_KG_PRESET_IDS = Object.keys(FAT_KG_PRESETS) as FatKgPresetId[];
export type FatKgPreset = FatKgPresetId | "custom";
export const FAT_KG_PRESET_OPTIONS: FatKgPreset[] = [...FAT_KG_PRESET_IDS, "custom"];

/** Diet styles, the alternative: the share of calories that comes from fat. */
export const FAT_PCT_PRESETS = {
  lowerFat: 20,
  balanced: 30,
  lowerCarb: 40,
  keto: 70,
} as const;
export type FatPctPresetId = keyof typeof FAT_PCT_PRESETS;
export const FAT_PCT_PRESET_IDS = Object.keys(FAT_PCT_PRESETS) as FatPctPresetId[];
export type FatPctPreset = FatPctPresetId | "custom";
export const FAT_PCT_PRESET_OPTIONS: FatPctPreset[] = [...FAT_PCT_PRESET_IDS, "custom"];

/** Below this, fat may not cover essential fatty acids and hormone health (g per kg per day). */
export const MIN_FAT_G_PER_KG = 0.5;

export const MACRO_LIMITS = {
  kcal: { min: 1000, max: 6000 },
  proteinPerKg: { min: 0.8, max: 3.3 },
  fatPerKg: { min: 0.3, max: 2.5 },
  fatPct: { min: 15, max: 80 },
} as const;
