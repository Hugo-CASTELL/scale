import type { Computation } from "../tdee/compute";
import type { TdeeState } from "../tdee/state";
import { firstBlockedStep as firstBlocked } from "./slides";

/** Calorie goal quiz slides, in order: how it works, questions (quick mode only), payoff. Each belongs to a chapter of the side rail. */
export const SLIDES = [
  { id: "intro", kind: "info", chapter: "why" },
  { id: "math", kind: "info", chapter: "why" },
  { id: "tips", kind: "info", chapter: "why" },
  { id: "units", kind: "question", chapter: "you" },
  { id: "sex", kind: "question", chapter: "you" },
  { id: "age", kind: "question", chapter: "you" },
  { id: "height", kind: "question", chapter: "you" },
  { id: "weight", kind: "question", chapter: "you" },
  { id: "activity", kind: "question", chapter: "you" },
  { id: "goal", kind: "question", chapter: "you" },
  { id: "result", kind: "result", chapter: "target" },
  { id: "account", kind: "account", chapter: "target" },
] as const;

export const CHAPTERS = ["why", "you", "target"] as const;
export type ChapterId = (typeof CHAPTERS)[number];

export type Slide = (typeof SLIDES)[number];
export type SlideId = Slide["id"];
export const LAST_STEP = SLIDES.length - 1;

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

/** The first slide that still blocks, so a resumed visit can't skip past it. */
export function firstBlockedStep(state: TdeeState, comp: Computation): number {
  return firstBlocked(SLIDES, (id) => canAdvance(id, state, comp));
}
