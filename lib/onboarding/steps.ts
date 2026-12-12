import type { Computation } from "../tdee/compute";
import type { TdeeState } from "../tdee/state";

/** Onboarding slides, in order: why, questions (quick mode only), payoff. */
export const SLIDES = [
  { id: "intro", kind: "info" },
  { id: "why", kind: "info" },
  { id: "custom", kind: "info" },
  { id: "units", kind: "question" },
  { id: "sex", kind: "question" },
  { id: "age", kind: "question" },
  { id: "height", kind: "question" },
  { id: "weight", kind: "question" },
  { id: "activity", kind: "question" },
  { id: "goal", kind: "question" },
  { id: "result", kind: "result" },
  { id: "account", kind: "account" },
] as const;

export type Slide = (typeof SLIDES)[number];
export type SlideId = Slide["id"];
export const LAST_STEP = SLIDES.length - 1;

/** Keeps a stored step inside the slide list. */
export function clampStep(n: unknown): number {
  return typeof n === "number" && Number.isInteger(n) ? Math.min(Math.max(n, 0), LAST_STEP) : 0;
}

const filled = (raw: string) => raw.trim() !== "";

/**
 * Whether the user may leave this slide forward. A question slide needs its own fields filled
 * and valid (compute() leaves empty fields without an error, so emptiness is checked here).
 */
export function canAdvance(id: SlideId, state: TdeeState, comp: Computation): boolean {
  switch (id) {
    case "age":
      return filled(state.age) && !comp.errors.age;
    case "weight":
      return filled(state.weight) && !comp.errors.weight;
    case "height":
      return filled(state.unit === "metric" ? state.heightCm : state.heightFt) && !comp.errors.height;
    case "activity":
      return state.quickBy === "level" || (filled(state.steps) && !comp.errors.steps);
    case "goal":
    case "result":
      // Every answer is in: the target can be shown.
      return comp.maintenance !== null;
    default:
      return true;
  }
}

/** The first slide (from the questions on) that still blocks, so a resumed visit can't skip past it. */
export function firstBlockedStep(state: TdeeState, comp: Computation): number {
  const i = SLIDES.findIndex((s) => !canAdvance(s.id, state, comp));
  return i === -1 ? LAST_STEP : i;
}
