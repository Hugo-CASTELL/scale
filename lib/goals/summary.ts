import type { Sex } from "../tdee/bmr";
import { compute } from "../tdee/compute";
import type { GoalPreset } from "../tdee/goal";
import type { Mode, TdeeState } from "../tdee/state";
import type { UnitSystem } from "../tdee/units";

/** Figures stored with a pinned goal, all derived from the calculator state. */
export interface GoalSummary {
  kcal: number;
  maintenance: number;
  bmr: number;
  goalPreset: GoalPreset;
  ratePct: number;
  mode: Mode;
  weightKg: number;
}

/** A pinned goal as sent to the client (no raw inputs, ISO dates). */
export interface GoalDTO extends GoalSummary {
  id: string;
  /** Unit system the goal was entered in, to show the weight the same way. */
  unit: UnitSystem;
  /** Sex entered in the calculator, to preselect sex-specific choices elsewhere. */
  sex: Sex;
  pinnedAt: string;
  /** null for the current goal. */
  replacedAt: string | null;
}

/** Summary of the calculator state, or null while the form is incomplete or invalid. */
export function summarizeGoal(state: TdeeState): GoalSummary | null {
  const c = compute(state);
  if (c.bmr === null || c.maintenance === null || !c.body) return null;
  return {
    kcal: Math.round(c.maintenance + c.adjustment),
    maintenance: Math.round(c.maintenance),
    bmr: Math.round(c.bmr),
    goalPreset: state.goalPreset,
    ratePct: Math.round(c.ratePct * 100) / 100,
    mode: state.mode,
    // 0.01 kg keeps a weight entered in lb exact when shown back in lb.
    weightKg: Math.round(c.body.kg * 100) / 100,
  };
}

/** Differences of a goal against another one (usually the current goal): goal − reference. */
export function compareGoal(goal: GoalSummary, reference: GoalSummary) {
  return {
    kcal: goal.kcal - reference.kcal,
    maintenance: goal.maintenance - reference.maintenance,
    bmr: goal.bmr - reference.bmr,
    weightKg: Math.round((goal.weightKg - reference.weightKg) * 100) / 100,
  };
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Whole days a goal was (or has been) active. */
export function activeDays(pinnedAt: string | Date, until: string | Date): number {
  const ms = new Date(until).getTime() - new Date(pinnedAt).getTime();
  return Math.max(0, Math.floor(ms / DAY_MS));
}
