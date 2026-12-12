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

/** Diet styles: the share of calories that comes from fat. Carbs take what is left. */
export const FAT_PRESETS = {
  lowerFat: 20,
  balanced: 30,
  lowerCarb: 40,
  keto: 70,
} as const;
export type FatPresetId = keyof typeof FAT_PRESETS;
export const FAT_PRESET_IDS = Object.keys(FAT_PRESETS) as FatPresetId[];
export type FatPreset = FatPresetId | "custom";
export const FAT_PRESET_OPTIONS: FatPreset[] = [...FAT_PRESET_IDS, "custom"];

/** Below this, fat may not cover essential fatty acids and hormone health (g per kg per day). */
export const MIN_FAT_G_PER_KG = 0.5;

export const MACRO_LIMITS = {
  kcal: { min: 1000, max: 6000 },
  proteinPerKg: { min: 0.8, max: 3.3 },
  fatPct: { min: 15, max: 80 },
} as const;
