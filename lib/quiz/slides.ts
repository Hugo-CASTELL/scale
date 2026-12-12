/** A quiz slide: its id, how it renders, and the chapter of the side rail it belongs to. */
export interface QuizSlide {
  readonly id: string;
  readonly kind: string;
  readonly chapter: string;
}

/** Where a chapter's slides start and end (inclusive); a chapter's slides are contiguous. */
export function chapterRange(slides: readonly QuizSlide[], chapter: string): { first: number; last: number } {
  const first = slides.findIndex((s) => s.chapter === chapter);
  return { first, last: slides.findLastIndex((s) => s.chapter === chapter) };
}

/** Keeps a stored step inside the slide list. */
export function clampStep(n: unknown, last: number): number {
  return typeof n === "number" && Number.isInteger(n) ? Math.min(Math.max(n, 0), last) : 0;
}

/** The first slide that still blocks, so a resumed visit can't skip past it. */
export function firstBlockedStep<S extends QuizSlide>(slides: readonly S[], canAdvance: (id: S["id"]) => boolean): number {
  const i = slides.findIndex((s) => !canAdvance(s.id));
  return i === -1 ? slides.length - 1 : i;
}
