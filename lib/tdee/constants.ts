/**
 * Base of Refined and Deeper modes: the "Sedentary" factor. Covers digestion (~10% of intake)
 * and basic daily living up to STEP_BASELINE steps, so both modes agree at zero training.
 */
export const BASE_FACTOR = 1.2;

/** Daily steps already included in BASE_FACTOR; only steps above this count as extra. */
export const STEP_BASELINE = 2500;

/** Stride length as a fraction of height. */
export const STRIDE_RATIO = 0.415;

/** Extra (net) kcal burned walking, per kg of body weight per km. */
export const WALK_NET_KCAL_PER_KG_KM = 0.5;

/** The goal's daily deficit or surplus is capped at this share of maintenance. */
export const MAX_GOAL_SHARE = 0.25;

/** Approximate energy in 1 kg of body weight change (kcal). */
export const KCAL_PER_KG = 7700;

export const QUICK_MULTIPLIERS = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  very: 1.725,
  extra: 1.9,
} as const;
export type ActivityLevel = keyof typeof QUICK_MULTIPLIERS;
export const ACTIVITY_LEVELS = Object.keys(QUICK_MULTIPLIERS) as ActivityLevel[];

/**
 * Quick mode "by steps": the least average daily steps of each level, from the lowest level up.
 * A rough mapping of the levels' descriptions to walking volume, about 5,000 steps a level.
 */
export const STEP_LEVELS: readonly { level: ActivityLevel; minSteps: number }[] = [
  { level: "sedentary", minSteps: 0 },
  { level: "light", minSteps: 5000 },
  { level: "moderate", minSteps: 10000 },
  { level: "very", minSteps: 15000 },
  { level: "extra", minSteps: 20000 },
];

export const INTENSITIES = ["light", "moderate", "hard"] as const;
export type Intensity = (typeof INTENSITIES)[number];

export const MET = {
  gym: { light: 3.5, moderate: 5, hard: 6 },
  cardio: { light: 5, moderate: 7, hard: 10 },
} as const satisfies Record<string, Record<Intensity, number>>;
export type SessionKind = keyof typeof MET;

export const LIMITS = {
  age: { min: 18, max: 100 },
  weightKg: { min: 30, max: 300 },
  heightCm: { min: 120, max: 230 },
  bodyFat: { min: 3, max: 60 },
  steps: { min: 0, max: 50000 },
  sessionsPerWeek: { min: 0, max: 14 },
  durationMin: { min: 0, max: 300 },
  sessionKcal: { min: 0, max: 3000 },
  ratePct: { min: 0, max: 1.5 },
  overrideKcal: { min: 0, max: 2000 },
} as const;
