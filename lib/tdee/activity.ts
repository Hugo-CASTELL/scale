import {
  BASE_FACTOR,
  MET,
  QUICK_MULTIPLIERS,
  STEP_BASELINE,
  STEP_LEVELS,
  STRIDE_RATIO,
  WALK_NET_KCAL_PER_KG_KM,
  type ActivityLevel,
  type Intensity,
  type SessionKind,
} from "./constants";

export function quickTdee(bmr: number, level: ActivityLevel): number {
  return bmr * QUICK_MULTIPLIERS[level];
}

/** The quick-mode level matching an average number of daily steps (see STEP_LEVELS). */
export function levelFromSteps(steps: number): ActivityLevel {
  let level = STEP_LEVELS[0].level;
  for (const band of STEP_LEVELS) if (steps >= band.minSteps) level = band.level;
  return level;
}

/** Net kcal per 1000 steps = 0.5 × kg × (0.415 × height_m). */
export function kcalPer1000Steps(kg: number, cm: number): number {
  const strideKm = (STRIDE_RATIO * cm) / 100 / 1000;
  return WALK_NET_KCAL_PER_KG_KM * kg * strideKm * 1000;
}

/** Net kcal from daily steps above the baseline already in BASE_FACTOR. */
export function stepsKcal(kg: number, cm: number, steps: number): number {
  const extra = Math.max(0, steps - STEP_BASELINE);
  return (extra / 1000) * kcalPer1000Steps(kg, cm);
}

/** Net session kcal = (MET − 1) × kg × hours. */
export function sessionKcal(kind: SessionKind, intensity: Intensity, minutes: number, kg: number): number {
  return (MET[kind][intensity] - 1) * kg * (minutes / 60);
}

export function baseTdee(bmr: number): number {
  return bmr * BASE_FACTOR;
}

export interface RefinedInput {
  bmr: number;
  kg: number;
  cm: number;
  steps: number;
  gymPerWeek: number;
  gymKcal: number;
  cardioPerWeek: number;
  cardioKcal: number;
}

export interface RefinedResult {
  base: number;
  steps: number;
  exercise: number;
  total: number;
}

export function refinedTdee(i: RefinedInput): RefinedResult {
  const base = baseTdee(i.bmr);
  const steps = stepsKcal(i.kg, i.cm, i.steps);
  const exercise = (i.gymPerWeek * i.gymKcal + i.cardioPerWeek * i.cardioKcal) / 7;
  return { base, steps, exercise, total: base + steps + exercise };
}

export interface DeeperInput {
  bmr: number;
  kg: number;
  cm: number;
  minSteps: number;
  gymKcal: number;
  cardioKcal: number;
  gymDays: number;
  cardioDays: number;
  bothDays: number;
}

export interface DeeperResult {
  rest: number;
  gym: number;
  cardio: number;
  both: number;
  restDays: number;
  activeDays: number;
  weeklyAverage: number;
  /** True when the day counts add up to more than 7. */
  overbooked: boolean;
}

/**
 * Four day-type targets. gymDays / cardioDays count days with only that session;
 * bothDays counts days with both. The remaining days of the week are rest days.
 */
export function deeperTdee(i: DeeperInput): DeeperResult {
  const rest = baseTdee(i.bmr) + stepsKcal(i.kg, i.cm, i.minSteps);
  const gym = rest + i.gymKcal;
  const cardio = rest + i.cardioKcal;
  const both = rest + i.gymKcal + i.cardioKcal;
  const active = i.gymDays + i.cardioDays + i.bothDays;
  const overbooked = active > 7;
  const restDays = Math.max(0, 7 - active);
  const days = overbooked ? active : 7;
  const weeklyAverage =
    (rest * restDays + gym * i.gymDays + cardio * i.cardioDays + both * i.bothDays) / days;
  return { rest, gym, cardio, both, restDays, activeDays: active, weeklyAverage, overbooked };
}
