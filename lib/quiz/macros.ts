import type { MacroComputation } from "../macros/compute";
import { firstBlockedStep as firstBlocked } from "./slides";

/** Macros quiz slides, in order: why, questions, payoff. Each belongs to a chapter of the side rail. */
export const SLIDES = [
  { id: "intro", kind: "info", chapter: "why" },
  { id: "plate", kind: "info", chapter: "why" },
  { id: "calories", kind: "question", chapter: "you" },
  { id: "training", kind: "question", chapter: "you" },
  { id: "fat", kind: "question", chapter: "you" },
  { id: "result", kind: "result", chapter: "split" },
  { id: "next", kind: "next", chapter: "split" },
] as const;

export const CHAPTERS = ["why", "you", "split"] as const;
export type ChapterId = (typeof CHAPTERS)[number];

export type Slide = (typeof SLIDES)[number];
export type SlideId = Slide["id"];
export const LAST_STEP = SLIDES.length - 1;

/** Whether the user may leave this slide forward: the goal and weight must be known, then the split must be complete. */
export function canAdvance(id: SlideId, comp: MacroComputation): boolean {
  switch (id) {
    case "calories":
      return comp.kcal !== null && comp.kg !== null;
    case "training":
      // A custom amount must be valid before moving on.
      return comp.proteinPerKg !== null;
    case "fat":
    case "result":
      return comp.split !== null;
    default:
      return true;
  }
}

export function firstBlockedStep(comp: MacroComputation): number {
  return firstBlocked(SLIDES, (id) => canAdvance(id, comp));
}
