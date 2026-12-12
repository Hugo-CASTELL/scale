import { ACTIVITY_LEVELS, INTENSITIES, type ActivityLevel, type Intensity } from "./constants";
import type { Sex } from "./bmr";
import { GOAL_PRESET_OPTIONS, type GoalPreset, type OverrideSign } from "./goal";
import type { UnitSystem } from "./units";

export type Mode = "quick" | "refined" | "deeper";
export const MODES: Mode[] = ["quick", "refined", "deeper"];

/** How quick mode picks the level: from its description, or from the average daily steps. */
export type QuickBy = "level" | "steps";
export const QUICK_BY: QuickBy[] = ["level", "steps"];

export interface SessionInput {
  perWeek: string;
  intensity: Intensity;
  minutes: string;
  useOverride: boolean;
  kcal: string;
}

/** Raw form state. Numbers are strings so partial input ("1,", "") survives typing. */
export interface TdeeState {
  v: 1;
  unit: UnitSystem;
  sex: Sex;
  age: string;
  /** In kg or lb depending on `unit`. */
  weight: string;
  heightCm: string;
  heightFt: string;
  heightIn: string;
  useBodyFat: boolean;
  bodyFat: string;
  /** Resistance-trained: switches the lean-mass equation to Tinsley 2019. */
  athlete: boolean;
  mode: Mode;
  quickBy: QuickBy;
  level: ActivityLevel;
  /** Average daily steps: quick mode by steps, and refined mode. */
  steps: string;
  gym: SessionInput;
  cardio: SessionInput;
  deeper: {
    minSteps: string;
    gymKcal: string;
    cardioKcal: string;
    gymDays: string;
    cardioDays: string;
    bothDays: string;
  };
  goalPreset: GoalPreset;
  /** Direction and rate of the "custom" preset. */
  goal: "cut" | "bulk";
  rate: string;
  /** The custom ±kcal adjustment only applies when this is checked. */
  useOverride: boolean;
  overrideSign: OverrideSign;
  overrideKcal: string;
}

export const DEFAULT_STATE: TdeeState = {
  v: 1,
  unit: "metric",
  sex: "male",
  age: "",
  weight: "",
  heightCm: "",
  heightFt: "",
  heightIn: "",
  useBodyFat: false,
  bodyFat: "",
  athlete: false,
  mode: "quick",
  quickBy: "level",
  level: "moderate",
  steps: "7000",
  gym: { perWeek: "3", intensity: "moderate", minutes: "60", useOverride: false, kcal: "" },
  cardio: { perWeek: "2", intensity: "moderate", minutes: "45", useOverride: false, kcal: "" },
  deeper: {
    minSteps: "6000",
    gymKcal: "250",
    cardioKcal: "350",
    gymDays: "2",
    cardioDays: "1",
    bothDays: "1",
  },
  goalPreset: "maintain",
  goal: "cut",
  rate: "0.75",
  useOverride: false,
  overrideSign: "add",
  overrideKcal: "0",
};

/** Merge stored JSON over defaults, dropping anything malformed. */
export function hydrateState(raw: unknown): TdeeState {
  if (!raw || typeof raw !== "object" || (raw as { v?: unknown }).v !== 1) return DEFAULT_STATE;
  const r = raw as Partial<TdeeState>;
  const pick = <T>(base: T, value: unknown): T => {
    if (base === null || typeof base !== "object") {
      return typeof value === typeof base ? (value as T) : base;
    }
    const out = { ...base } as Record<string, unknown>;
    if (value && typeof value === "object") {
      for (const key of Object.keys(out)) {
        out[key] = pick(out[key], (value as Record<string, unknown>)[key]);
      }
    }
    return out as T;
  };
  const out = pick(DEFAULT_STATE, r);
  const oneOf = <T extends string>(value: T, allowed: readonly T[], fallback: T): T =>
    allowed.includes(value) ? value : fallback;
  const d = DEFAULT_STATE;
  out.unit = oneOf(out.unit, ["metric", "imperial"], d.unit);
  out.sex = oneOf(out.sex, ["male", "female"], d.sex);
  out.mode = oneOf(out.mode, MODES, d.mode);
  out.quickBy = oneOf(out.quickBy, QUICK_BY, d.quickBy);
  out.level = oneOf(out.level, ACTIVITY_LEVELS, d.level);
  out.gym.intensity = oneOf(out.gym.intensity, INTENSITIES, d.gym.intensity);
  out.cardio.intensity = oneOf(out.cardio.intensity, INTENSITIES, d.cardio.intensity);
  out.goalPreset = oneOf(out.goalPreset, GOAL_PRESET_OPTIONS, d.goalPreset);
  out.goal = oneOf(out.goal, ["cut", "bulk"], d.goal);
  out.overrideSign = oneOf(out.overrideSign, ["add", "subtract"], d.overrideSign);
  return out;
}
