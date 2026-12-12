"use client";

import { useTranslations } from "next-intl";
import { use, useCallback, useEffect, useMemo, useRef, useSyncExternalStore, type FormEvent } from "react";
import { useTdeeState } from "@/components/tdee/useTdeeState";
import { useRouter } from "@/i18n/navigation";
import { LAST_STEP, SLIDES, canAdvance, clampStep, firstBlockedStep, type SlideId } from "@/lib/onboarding/steps";
import { compute } from "@/lib/tdee/compute";
import type { TdeeState } from "@/lib/tdee/state";
import { AccountSlide } from "./AccountSlide";
import { InfoSlide } from "./InfoSlide";
import { QuestionSlide } from "./QuestionSlide";
import { ResultSlide } from "./ResultSlide";

export type OnboardingStatus = { signedIn: boolean; providers: { google: boolean; apple: boolean } };

/*
 * Current slide, kept for this tab in sessionStorage: a reload, or the full-page return from an
 * OAuth sign-in, resumes where the user was. The answers themselves live in the calculator's store.
 */
const STEP_KEY = "scale.onboarding.step";
const stepListeners = new Set<() => void>();
let memoryStep = 0;
/** Which way the last move went, for the slide-in animation. */
let lastDirection: "forward" | "back" = "forward";

function readStep(): number {
  try {
    const raw = window.sessionStorage.getItem(STEP_KEY);
    return raw === null ? memoryStep : clampStep(Number(raw));
  } catch {
    return memoryStep; // Storage blocked.
  }
}

function writeStep(step: number | null) {
  memoryStep = step ?? 0;
  try {
    if (step === null) window.sessionStorage.removeItem(STEP_KEY);
    else window.sessionStorage.setItem(STEP_KEY, String(step));
  } catch {
    /* ignore */
  }
  stepListeners.forEach((l) => l());
}

function subscribeStep(listener: () => void) {
  stepListeners.add(listener);
  return () => {
    stepListeners.delete(listener);
  };
}

/** The questions only cover quick mode with Mifflin-St Jeor: turn off what the slides can't show. */
function toQuickMode(s: TdeeState): TdeeState {
  if (s.mode === "quick" && !s.useBodyFat && !s.useOverride && s.goalPreset !== "custom") return s;
  return { ...s, mode: "quick", useBodyFat: false, useOverride: false, goalPreset: s.goalPreset === "custom" ? "maintain" : s.goalPreset };
}

/** Slides that open the keyboard on arrival: their first text field takes the focus. */
const FOCUS_INPUT: readonly SlideId[] = ["age", "height", "weight"];

/**
 * Onboarding slides. `status` is the unresolved session read, so this renders inside <Suspense>.
 * Signed-in users (including right after signing in on the last slide) are sent home.
 */
export function Onboarding({ status }: { status: Promise<OnboardingStatus> }) {
  const s = use(status);
  const router = useRouter();
  useEffect(() => {
    if (!s.signedIn) return;
    writeStep(null);
    router.replace("/");
  }, [s.signedIn, router]);
  if (s.signedIn) return <OnboardingFallback />;
  return <Slides providers={s.providers} />;
}

export function OnboardingFallback() {
  const t = useTranslations("Start");
  return (
    <div className="mx-auto flex min-h-[60dvh] max-w-xl items-center justify-center">
      <p className="caps text-ink-2">{t("loading")}</p>
    </div>
  );
}

function Slides({ providers }: { providers: OnboardingStatus["providers"] }) {
  const t = useTranslations("Start");
  const [state, update] = useTdeeState();
  const comp = useMemo(() => compute(state), [state]);
  const stored = useSyncExternalStore(subscribeStep, readStep, () => 0);
  // Never show a slide past an unanswered question (answers cleared, or changed in another tab).
  const step = Math.min(stored, firstBlockedStep(state, comp));
  const slide = SLIDES[step];
  const allowed = canAdvance(slide.id, state, comp);

  const moved = useRef(false);
  const slideRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const go = useCallback((to: number) => {
    lastDirection = to < step ? "back" : "forward";
    moved.current = true;
    writeStep(clampStep(to));
  }, [step]);

  const next = (e?: FormEvent) => {
    e?.preventDefault();
    if (!allowed || step >= LAST_STEP) return;
    update(toQuickMode);
    go(step + 1);
  };

  // After a move (not on first load), focus the new slide: its field when it asks for a number, else its title.
  useEffect(() => {
    if (!moved.current) return;
    const input = FOCUS_INPUT.includes(slide.id) ? slideRef.current?.querySelector<HTMLInputElement>("input[type=text]") : null;
    (input ?? headingRef.current)?.focus();
  }, [slide.id]);

  const primaryLabel =
    slide.id === "intro" ? t("getStarted") : slide.id === "custom" ? t("letsGo") : slide.id === "goal" ? t("seeTarget") : slide.id === "result" ? t("keep") : t("next");

  const body = (
    <>
      <div ref={slideRef} key={slide.id} data-dir={lastDirection} className="slide-in flex-1 pt-6 pb-8 sm:pt-10">
        {slide.kind === "info" && <InfoSlide id={slide.id} headingRef={headingRef} />}
        {slide.kind !== "info" && (
          <>
            <h1 ref={headingRef} tabIndex={-1} className="font-display text-[clamp(2rem,8vw,2.75rem)] leading-[1.02] font-semibold tracking-[-0.04em] outline-none">
              {t(`${slide.id}.title`)}
              <span className="text-accent">.</span>
            </h1>
            {slide.kind !== "result" && <p className="mt-3 text-lg leading-relaxed text-ink-2">{t(`${slide.id}.body`)}</p>}
            <div className="mt-8">
              {slide.kind === "question" && <QuestionSlide id={slide.id} state={state} update={update} comp={comp} />}
              {slide.kind === "result" && <ResultSlide state={state} comp={comp} />}
              {slide.kind === "account" && <AccountSlide providers={providers} onStartOver={() => go(0)} />}
            </div>
          </>
        )}
      </div>

      <div className="sticky bottom-0 z-10 -mx-5 flex items-center gap-3 border-t border-line bg-paper px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:mx-0 sm:border-t-0 sm:px-0">
        {step > 0 && (
          <button type="button" onClick={() => go(step - 1)} className="focus-ring inline-flex min-h-12 items-center gap-2 rounded-full border border-line px-5 font-medium transition-colors hover:border-ink">
            <span aria-hidden="true">←</span>
            {t("back")}
          </button>
        )}
        {slide.kind !== "account" && (
          <button
            type="submit"
            disabled={!allowed}
            className="focus-ring ml-auto inline-flex min-h-12 flex-1 items-center justify-center gap-3 rounded-full bg-ink px-6 font-medium text-paper transition-opacity disabled:opacity-40 sm:flex-none"
          >
            {primaryLabel}
            <span aria-hidden="true">→</span>
          </button>
        )}
      </div>
    </>
  );

  return (
    <div className="-mb-16 mx-auto flex min-h-[calc(100dvh-3.5rem)] max-w-xl flex-col sm:min-h-[calc(100dvh-4rem)]">
      <div className="pt-6">
        <div className="flex items-center justify-between gap-4">
          <p className="caps text-ink-2">{t("eyebrow")}</p>
          <p className="caps text-ink-2 tabular-nums">{t("progress", { current: step + 1, total: SLIDES.length })}</p>
        </div>
        <div aria-hidden="true" className="mt-3 h-1 overflow-hidden rounded-full bg-line">
          <div className="h-full rounded-full bg-accent transition-[width] duration-300" style={{ width: `${((step + 1) / SLIDES.length) * 100}%` }} />
        </div>
      </div>
      {/* The account slide holds the sign-in dialog, which has its own <form>: no wrapping form there. */}
      {slide.kind === "account" ? (
        <div className="flex flex-1 flex-col">{body}</div>
      ) : (
        <form onSubmit={next} noValidate className="flex flex-1 flex-col">
          {body}
        </form>
      )}
    </div>
  );
}
