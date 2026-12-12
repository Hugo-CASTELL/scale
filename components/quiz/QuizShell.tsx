"use client";

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useSyncExternalStore, type FormEvent, type ReactNode, type RefObject } from "react";
import { chapterRange, clampStep, type QuizSlide } from "@/lib/quiz/slides";

/*
 * A quiz's current slide, kept for this tab in sessionStorage: a reload, or the full-page return
 * from an OAuth sign-in, resumes where the user was. The answers themselves live in their own stores.
 */
export function createStepStore(key: string, lastStep: number) {
  const listeners = new Set<() => void>();
  let memory = 0;

  function read(): number {
    try {
      const raw = window.sessionStorage.getItem(key);
      return raw === null ? memory : clampStep(Number(raw), lastStep);
    } catch {
      return memory; // Storage blocked.
    }
  }

  function write(step: number | null) {
    memory = step ?? 0;
    try {
      if (step === null) window.sessionStorage.removeItem(key);
      else window.sessionStorage.setItem(key, String(step));
    } catch {
      /* ignore */
    }
    listeners.forEach((l) => l());
  }

  function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }

  return { read, write, subscribe, lastStep };
}
export type StepStore = ReturnType<typeof createStepStore>;

/** Which way the last move went, for the slide-in animation. */
let lastDirection: "forward" | "back" = "forward";

export interface SlideContext {
  headingRef: RefObject<HTMLHeadingElement | null>;
  /** Moves to another slide. */
  go: (step: number) => void;
}

interface QuizShellProps<S extends QuizSlide> {
  slides: readonly S[];
  chapters: readonly S["chapter"][];
  steps: StepStore;
  eyebrow: string;
  chapterName: (chapter: S["chapter"]) => string;
  canAdvance: (id: S["id"]) => boolean;
  /** The first slide still blocked by a missing answer: the user never sees past it. */
  firstBlocked: number;
  primaryLabel: (id: S["id"]) => string;
  /** Runs when the user moves forward, before the move. */
  onNext?: () => void;
  /** Slides that open the keyboard on arrival: their first text field takes the focus. */
  focusInput?: readonly S["id"][];
  renderSlide: (slide: S, ctx: SlideContext) => ReactNode;
}

/**
 * The quiz frame shared by every quiz: progress, chapter rail, the slide, and the Back / Next bar.
 * The last slide holds its own actions (links, a sign-in form), so it has no Next and no wrapping form.
 */
export function QuizShell<S extends QuizSlide>({
  slides,
  chapters,
  steps,
  eyebrow,
  chapterName,
  canAdvance,
  firstBlocked,
  primaryLabel,
  onNext,
  focusInput = [],
  renderSlide,
}: QuizShellProps<S>) {
  const t = useTranslations("Quiz");
  const stored = useSyncExternalStore(steps.subscribe, steps.read, () => 0);
  // Never show a slide past an unanswered question (answers cleared, or changed in another tab).
  const step = Math.min(stored, firstBlocked);
  const slide = slides[step];
  const allowed = canAdvance(slide.id);
  const last = step === steps.lastStep;

  const moved = useRef(false);
  const slideRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const go = useCallback(
    (to: number) => {
      lastDirection = to < step ? "back" : "forward";
      moved.current = true;
      steps.write(clampStep(to, steps.lastStep));
    },
    [step, steps],
  );

  const next = (e?: FormEvent) => {
    e?.preventDefault();
    if (!allowed || last) return;
    onNext?.();
    go(step + 1);
  };

  // After a move (not on first load), focus the new slide: its field when it asks for a number, else its title.
  const wantsInput = focusInput.includes(slide.id);
  useEffect(() => {
    if (!moved.current) return;
    const input = wantsInput ? slideRef.current?.querySelector<HTMLInputElement>("input[type=text]") : null;
    (input ?? headingRef.current)?.focus();
  }, [slide.id, wantsInput]);

  const body = (
    <>
      <div ref={slideRef} key={slide.id} data-dir={lastDirection} className="slide-in flex-1 pt-6 pb-8 sm:pt-8">
        {renderSlide(slide, { headingRef, go })}
      </div>

      <div className="sticky bottom-0 z-10 -mx-5 flex items-center gap-3 border-t border-line bg-paper px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:-mx-10 sm:rounded-b-[32px] sm:px-10 sm:pt-5 sm:pb-8">
        {step > 0 && (
          <button type="button" onClick={() => go(step - 1)} className="focus-ring inline-flex min-h-12 items-center gap-2 rounded-full border border-line px-5 font-medium transition-colors hover:border-ink">
            <span aria-hidden="true">←</span>
            {t("back")}
          </button>
        )}
        {!last && (
          <button
            type="submit"
            disabled={!allowed}
            className="focus-ring ml-auto inline-flex min-h-12 flex-1 items-center justify-center gap-3 rounded-full bg-ink px-6 font-medium text-paper transition-opacity disabled:opacity-40 sm:flex-none"
          >
            {primaryLabel(slide.id)}
            <span aria-hidden="true">→</span>
          </button>
        )}
      </div>
    </>
  );

  return (
    // Phone: the whole screen, actions pinned to its bottom. From `sm`: a card centred on the page,
    // actions on its bottom edge. From `lg`: a chapter rail beside the card.
    <div className="-mb-16 mx-auto flex min-h-[calc(100dvh-3.5rem-env(safe-area-inset-top))] max-w-xl flex-col sm:mb-0 sm:min-h-[calc(100dvh-7.5rem-env(safe-area-inset-top))] sm:justify-center sm:py-8 lg:grid lg:max-w-[56rem] lg:grid-cols-[13rem_minmax(0,1fr)] lg:content-center lg:items-start lg:gap-12">
      <ChapterRail slides={slides} chapters={chapters} step={step} eyebrow={eyebrow} chapterName={chapterName} />
      <div className="flex flex-1 flex-col sm:min-h-[38rem] sm:flex-none sm:rounded-[32px] sm:border sm:border-line sm:bg-paper sm:px-10 sm:pt-8 sm:shadow-[0_32px_64px_-40px_var(--panel-shadow)]">
        <div className="pt-6 sm:pt-0">
          <div className="flex items-center justify-between gap-4 lg:justify-end">
            <p className="caps text-ink-2 lg:hidden">{eyebrow}</p>
            <p className="caps text-ink-2 tabular-nums">{t("progress", { current: step + 1, total: slides.length })}</p>
          </div>
          <div aria-hidden="true" className="mt-3 h-1 overflow-hidden rounded-full bg-line">
            <div className="h-full rounded-full bg-accent transition-[width] duration-300" style={{ width: `${((step + 1) / slides.length) * 100}%` }} />
          </div>
        </div>
        {/* The last slide may hold a form of its own (the sign-in dialog): no wrapping form there. */}
        {last ? (
          <div className="flex flex-1 flex-col">{body}</div>
        ) : (
          <form onSubmit={next} noValidate className="flex flex-1 flex-col">
            {body}
          </form>
        )}
      </div>
    </div>
  );
}

/** Title and lead of a question, result or closing slide. */
export function SlideHeading({ headingRef, title, body }: { headingRef: RefObject<HTMLHeadingElement | null>; title: string; body?: string }) {
  return (
    <>
      <h1 ref={headingRef} tabIndex={-1} className="font-display text-[clamp(2rem,8vw,2.75rem)] leading-[1.02] font-semibold tracking-[-0.04em] outline-none">
        {title}
        <span className="text-accent">.</span>
      </h1>
      {body && <p className="mt-3 text-lg leading-relaxed text-ink-2">{body}</p>}
    </>
  );
}

/** A bulleted list of short promises, as on the closing slides. */
export function DotList({ points }: { points: string[] }) {
  return (
    <ul className="grid gap-3">
      {points.map((p) => (
        <li key={p} className="flex items-start gap-3">
          <span aria-hidden="true" className="mt-2 size-2 flex-none rounded-full bg-accent" />
          <span className="font-medium">{p}</span>
        </li>
      ))}
    </ul>
  );
}

export function QuizFallback() {
  const t = useTranslations("Quiz");
  return (
    <div className="mx-auto flex min-h-[60dvh] max-w-xl items-center justify-center">
      <p className="caps text-ink-2">{t("loading")}</p>
    </div>
  );
}

/** Desktop only: the chapters of the quiz, where the user is in them. */
function ChapterRail<S extends QuizSlide>({
  slides,
  chapters,
  step,
  eyebrow,
  chapterName,
}: {
  slides: readonly S[];
  chapters: readonly S["chapter"][];
  step: number;
  eyebrow: string;
  chapterName: (chapter: S["chapter"]) => string;
}) {
  const t = useTranslations("Quiz");
  return (
    <div className="hidden lg:sticky lg:top-24 lg:block lg:pt-8">
      <p className="caps text-ink-2">{eyebrow}</p>
      <ol aria-label={t("chaptersLabel")} className="mt-6 grid gap-1">
        {chapters.map((chapter, i) => {
          const { first, last } = chapterRange(slides, chapter);
          const state = step > last ? "done" : step >= first ? "current" : "todo";
          return (
            <li key={chapter} aria-current={state === "current" ? "step" : undefined} className="flex gap-3.5 py-2">
              <span
                aria-hidden="true"
                className={`grid size-7 flex-none place-items-center rounded-full text-xs font-semibold tabular-nums transition-colors ${
                  state === "done" ? "bg-ink text-paper" : state === "current" ? "bg-accent text-paper" : "border border-line text-ink-2"
                }`}
              >
                {state === "done" ? (
                  <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3.5 8.5l3 3 6-7" />
                  </svg>
                ) : (
                  i + 1
                )}
              </span>
              <span className="pt-0.5">
                <span className={`block font-medium ${state === "todo" ? "text-ink-2" : ""}`}>{chapterName(chapter)}</span>
                {state === "done" && <span className="sr-only"> · {t("done")}</span>}
                {state === "current" && (
                  <span className="caps mt-1 block text-ink-2 tabular-nums">
                    <span className="sr-only">{t("current")} · </span>
                    {t("chapterProgress", { current: step - first + 1, total: last - first + 1 })}
                  </span>
                )}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
