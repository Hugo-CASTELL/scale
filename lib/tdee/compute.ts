import { deeperTdee, kcalPer1000Steps, levelFromSteps, quickTdee, refinedTdee, sessionKcal, type DeeperResult, type RefinedResult } from "./activity";
import { katchMcArdle, leanMass, mifflinStJeor, tinsley, type Equation, type Sex } from "./bmr";
import { LIMITS, MET, type ActivityLevel } from "./constants";
import { GOAL_PRESETS, PRESET_IDS, capGoalDelta, goalDelta, overrideDelta, rateFromDelta, signedRate, type Goal, type GoalPreset } from "./goal";
import type { SessionInput, TdeeState } from "./state";
import { ftInToCm, kgToLb, lbToKg } from "./units";

export type FieldError = { kind: "required" } | { kind: "range"; min: number; max: number };

interface Range {
  min: number;
  max: number;
}

/** Accepts "72.5" and "72,5". Returns null for empty or non-numeric input. */
export function parseNumber(raw: string): number | null {
  const s = raw.trim().replace(",", ".");
  if (s === "") return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

interface Checked {
  value: number | null;
  error?: FieldError;
}

/** Empty input is "missing" without an error (results stay incomplete); bad input gets a range error. */
function check(raw: string, range: Range, fallback?: number): Checked {
  const n = parseNumber(raw);
  if (raw.trim() === "") return { value: fallback ?? null };
  if (n === null || n < range.min || n > range.max) {
    return { value: null, error: { kind: "range", min: range.min, max: range.max } };
  }
  return { value: n };
}

export type FieldKey =
  | "age"
  | "weight"
  | "height"
  | "bodyFat"
  | "steps"
  | "gym.perWeek"
  | "gym.minutes"
  | "gym.kcal"
  | "cardio.perWeek"
  | "cardio.minutes"
  | "cardio.kcal"
  | "deeper.minSteps"
  | "deeper.gymKcal"
  | "deeper.cardioKcal"
  | "deeper.gymDays"
  | "deeper.cardioDays"
  | "deeper.bothDays"
  | "rate"
  | "overrideKcal";

export interface SessionResult {
  estimate: number | null;
  perSession: number | null;
  perDay: number | null;
}

export interface Scenario {
  id: GoalPreset;
  /** Signed weekly rate in % of body weight (after the cap). */
  ratePct: number;
  /** The requested rate exceeded MAX_GOAL_SHARE of maintenance and was limited. */
  capped: boolean;
  /** Goal delta + custom adjustment. */
  delta: number;
  target: number;
}

export interface Computation {
  errors: Partial<Record<FieldKey, FieldError>>;
  equation: Equation;
  body: { kg: number; cm: number; age: number | null; sex: Sex; bodyFat: number | null } | null;
  bmr: number | null;
  lean: number | null;
  stepsPer1000: number | null;
  sessions: { gym: SessionResult; cardio: SessionResult };
  /** Estimates shown in Deeper-mode info texts. */
  deeperEstimates: { gym: number | null; cardio: number | null };
  /** The level quick mode uses: the one picked, or the one matching the steps (null while they are invalid). */
  quickLevel: ActivityLevel | null;
  quick: number | null;
  refined: RefinedResult | null;
  deeper: DeeperResult | null;
  /** Maintenance for the selected mode (weekly average in Deeper mode). */
  maintenance: number | null;
  goalDelta: number;
  overrideDelta: number;
  /** goalDelta + overrideDelta, applied to every target. */
  adjustment: number;
  /** Signed weekly rate of the selected goal, % of body weight (after the cap). */
  ratePct: number;
  /** The selected goal was limited to MAX_GOAL_SHARE of maintenance. */
  goalCapped: boolean;
  /** Goal delta before the cap. */
  requestedGoalDelta: number;
  /** Maintenance and every preset (plus custom when selected), cut → bulk. */
  scenarios: Scenario[];
}

export function weightRange(unit: TdeeState["unit"]): Range {
  return unit === "metric"
    ? LIMITS.weightKg
    : { min: Math.ceil(kgToLb(LIMITS.weightKg.min)), max: Math.floor(kgToLb(LIMITS.weightKg.max)) };
}

export function compute(s: TdeeState): Computation {
  const errors: Computation["errors"] = {};
  const take = (key: FieldKey, c: Checked) => {
    if (c.error) errors[key] = c.error;
    return c.value;
  };

  const equation: Equation = !s.useBodyFat ? "mifflin" : s.athlete ? "tinsley" : "katch";

  const age = take("age", check(s.age, LIMITS.age));
  const weightRaw = take("weight", check(s.weight, weightRange(s.unit)));
  const kg = weightRaw === null ? null : s.unit === "metric" ? weightRaw : lbToKg(weightRaw);

  let cm: number | null = null;
  if (s.unit === "metric") {
    cm = take("height", check(s.heightCm, LIMITS.heightCm));
  } else {
    const ft = parseNumber(s.heightFt);
    const inch = s.heightIn.trim() === "" ? 0 : parseNumber(s.heightIn);
    if (s.heightFt.trim() !== "") {
      const total = ft === null || inch === null ? null : ftInToCm(ft, inch);
      const limits = LIMITS.heightCm;
      if (total === null || total < limits.min || total > limits.max || (inch ?? 0) < 0 || (inch ?? 0) >= 12) {
        errors.height = { kind: "range", min: 4, max: 7 };
      } else {
        cm = total;
      }
    }
  }

  const bodyFat = s.useBodyFat ? take("bodyFat", check(s.bodyFat, LIMITS.bodyFat)) : null;

  let bmr: number | null = null;
  let lean: number | null = null;
  if (kg !== null && cm !== null) {
    if (equation !== "mifflin") {
      if (bodyFat !== null) {
        lean = leanMass(kg, bodyFat);
        bmr = equation === "tinsley" ? tinsley(kg, bodyFat) : katchMcArdle(kg, bodyFat);
      }
    } else if (age !== null) {
      bmr = mifflinStJeor(s.sex, kg, cm, age);
    }
  }
  const body = kg !== null && cm !== null ? { kg, cm, age, sex: s.sex, bodyFat } : null;

  const stepsPer1000 = body ? kcalPer1000Steps(body.kg, body.cm) : null;

  const session = (kind: "gym" | "cardio", input: SessionInput): SessionResult & { perWeek: number | null } => {
    const perWeek = take(`${kind}.perWeek`, check(input.perWeek, LIMITS.sessionsPerWeek, 0));
    const minutes = take(`${kind}.minutes`, check(input.minutes, LIMITS.durationMin, 0));
    const estimate = kg !== null && minutes !== null ? sessionKcal(kind, input.intensity, minutes, kg) : null;
    const override = input.useOverride ? take(`${kind}.kcal`, check(input.kcal, LIMITS.sessionKcal)) : null;
    const perSession = input.useOverride ? override : estimate;
    const perDay = perSession !== null && perWeek !== null ? (perSession * perWeek) / 7 : null;
    return { estimate, perSession, perDay, perWeek };
  };
  const gym = session("gym", s.gym);
  const cardio = session("cardio", s.cardio);

  const deeperEstimates = {
    gym: kg !== null ? (MET.gym.moderate - 1) * kg * 1 : null,
    cardio: kg !== null ? (MET.cardio.moderate - 1) * kg * 0.75 : null,
  };

  // Only validate fields of the active mode to avoid errors on hidden tabs.
  let quickLevel: ActivityLevel | null = null;
  let quick: number | null = null;
  let refined: RefinedResult | null = null;
  let deeper: DeeperResult | null = null;

  if (s.mode === "quick") {
    if (s.quickBy === "steps") {
      const steps = take("steps", check(s.steps, LIMITS.steps, 0));
      quickLevel = steps !== null ? levelFromSteps(steps) : null;
    } else {
      quickLevel = s.level;
    }
    quick = bmr !== null && quickLevel !== null ? quickTdee(bmr, quickLevel) : null;
  } else if (s.mode === "refined") {
    const steps = take("steps", check(s.steps, LIMITS.steps, 0));
    if (
      bmr !== null &&
      body &&
      steps !== null &&
      gym.perWeek !== null &&
      gym.perSession !== null &&
      cardio.perWeek !== null &&
      cardio.perSession !== null
    ) {
      refined = refinedTdee({
        bmr,
        kg: body.kg,
        cm: body.cm,
        steps,
        gymPerWeek: gym.perWeek,
        gymKcal: gym.perSession,
        cardioPerWeek: cardio.perWeek,
        cardioKcal: cardio.perSession,
      });
    }
  } else {
    const d = s.deeper;
    const minSteps = take("deeper.minSteps", check(d.minSteps, LIMITS.steps, 0));
    const gymKcal = take("deeper.gymKcal", check(d.gymKcal, LIMITS.sessionKcal, 0));
    const cardioKcal = take("deeper.cardioKcal", check(d.cardioKcal, LIMITS.sessionKcal, 0));
    const dayRange = { min: 0, max: 7 };
    const gymDays = take("deeper.gymDays", check(d.gymDays, dayRange, 0));
    const cardioDays = take("deeper.cardioDays", check(d.cardioDays, dayRange, 0));
    const bothDays = take("deeper.bothDays", check(d.bothDays, dayRange, 0));
    if (
      bmr !== null &&
      body &&
      minSteps !== null &&
      gymKcal !== null &&
      cardioKcal !== null &&
      gymDays !== null &&
      cardioDays !== null &&
      bothDays !== null
    ) {
      deeper = deeperTdee({ bmr, kg: body.kg, cm: body.cm, minSteps, gymKcal, cardioKcal, gymDays, cardioDays, bothDays });
    }
  }

  let goal: Goal;
  let rate: number | null;
  if (s.goalPreset === "custom") {
    goal = s.goal;
    rate = take("rate", check(s.rate, LIMITS.ratePct));
  } else {
    ({ goal, rate } = GOAL_PRESETS[s.goalPreset]);
  }
  const maintenance = quick ?? refined?.total ?? deeper?.weeklyAverage ?? null;

  const requested = kg !== null && rate !== null ? goalDelta(goal, rate, kg) : 0;
  const { delta: gDelta, capped: goalCapped } = maintenance !== null ? capGoalDelta(requested, maintenance) : { delta: requested, capped: false };
  const overrideKcal = s.useOverride ? take("overrideKcal", check(s.overrideKcal, LIMITS.overrideKcal, 0)) : 0;
  const oDelta = overrideDelta(s.overrideSign, overrideKcal ?? 0);

  const scenarios: Scenario[] = [];
  if (maintenance !== null && kg !== null) {
    const entries: { id: GoalPreset; goal: Goal; rate: number }[] = PRESET_IDS.map((id) => ({ id, ...GOAL_PRESETS[id] }));
    if (s.goalPreset === "custom" && rate !== null) entries.push({ id: "custom", goal, rate });
    for (const e of entries) {
      const goalPart = capGoalDelta(goalDelta(e.goal, e.rate, kg), maintenance);
      const delta = goalPart.delta + oDelta;
      scenarios.push({
        id: e.id,
        ratePct: goalPart.capped ? rateFromDelta(goalPart.delta, kg) : signedRate(e.goal, e.rate),
        capped: goalPart.capped,
        delta,
        target: maintenance + delta,
      });
    }
    scenarios.sort((a, b) => a.ratePct - b.ratePct);
  }

  return {
    errors,
    equation,
    body,
    bmr,
    lean,
    stepsPer1000,
    sessions: { gym, cardio },
    deeperEstimates,
    quickLevel,
    quick,
    refined,
    deeper,
    maintenance,
    goalDelta: gDelta,
    overrideDelta: oDelta,
    adjustment: gDelta + oDelta,
    ratePct: rate === null ? 0 : goalCapped && kg !== null ? rateFromDelta(gDelta, kg) : signedRate(goal, rate),
    goalCapped,
    requestedGoalDelta: requested,
    scenarios,
  };
}
