import { KCAL_PER_KG, MAX_GOAL_SHARE } from "./constants";

export type Goal = "maintain" | "cut" | "bulk";

/** Weekly rate as % of body weight. */
export const GOAL_PRESETS = {
  aggressiveCut: { goal: "cut", rate: 1 },
  cut: { goal: "cut", rate: 0.5 },
  leanCut: { goal: "cut", rate: 0.25 },
  maintain: { goal: "maintain", rate: 0 },
  leanBulk: { goal: "bulk", rate: 0.25 },
  bulk: { goal: "bulk", rate: 0.5 },
} as const satisfies Record<string, { goal: Goal; rate: number }>;
export type PresetId = keyof typeof GOAL_PRESETS;
export const PRESET_IDS = Object.keys(GOAL_PRESETS) as PresetId[];
export type GoalPreset = PresetId | "custom";
export const GOAL_PRESET_OPTIONS: GoalPreset[] = [...PRESET_IDS, "custom"];

/** Signed weekly rate in % (negative when cutting). */
export function signedRate(goal: Goal, rate: number): number {
  return goal === "cut" ? -rate : goal === "bulk" ? rate : 0;
}
export type OverrideSign = "add" | "subtract";

/** Daily kcal change for a weekly rate given as % of body weight. */
export function goalDelta(goal: Goal, ratePctPerWeek: number, kg: number): number {
  if (goal === "maintain") return 0;
  const perDay = ((ratePctPerWeek / 100) * kg * KCAL_PER_KG) / 7;
  return goal === "cut" ? -perDay : perDay;
}

export function overrideDelta(sign: OverrideSign, kcal: number): number {
  return sign === "add" ? kcal : -kcal;
}

export function applyAdjustments(tdee: number, delta: number): number {
  return tdee + delta;
}

/** Limit a goal delta to ±MAX_GOAL_SHARE of maintenance. */
export function capGoalDelta(delta: number, maintenance: number): { delta: number; capped: boolean } {
  const max = maintenance * MAX_GOAL_SHARE;
  if (Math.abs(delta) <= max) return { delta, capped: false };
  return { delta: Math.sign(delta) * max, capped: true };
}

/** Weekly rate (% of body weight) that a daily delta corresponds to. */
export function rateFromDelta(delta: number, kg: number): number {
  return ((delta * 7) / KCAL_PER_KG / kg) * 100;
}
