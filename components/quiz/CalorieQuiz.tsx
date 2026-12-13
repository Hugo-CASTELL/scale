"use client";

import { useTranslations } from "next-intl";
import { use, useEffect, useMemo } from "react";
import { BalanceArt, TrendArt, TuneArt } from "@/components/art/illustrations";
import { useTdeeState } from "@/components/tdee/useTdeeState";
import { useRouter } from "@/i18n/navigation";
import { CHAPTERS, LAST_STEP, SLIDES, canAdvance, firstBlockedStep, type SlideId } from "@/lib/quiz/calories";
import { compute } from "@/lib/tdee/compute";
import type { TdeeState } from "@/lib/tdee/state";
import { AccountSlide } from "./AccountSlide";
import { InfoSlide } from "./InfoSlide";
import { QuestionSlide } from "./QuestionSlide";
import { QuizFallback, QuizShell, SlideHeading, createStepStore } from "./QuizShell";
import { ResultSlide } from "./ResultSlide";

export type CalorieQuizStatus = { signedIn: boolean; providers: { google: boolean; apple: boolean } };

const steps = createStepStore("scale.quiz.calories.step", LAST_STEP);

/** The questions only cover quick mode with Mifflin-St Jeor: turn off what the slides can't show. */
function toQuickMode(s: TdeeState): TdeeState {
  if (s.mode === "quick" && !s.useBodyFat && !s.useOverride && s.goalPreset !== "custom") return s;
  return { ...s, mode: "quick", useBodyFat: false, useOverride: false, goalPreset: s.goalPreset === "custom" ? "maintain" : s.goalPreset };
}

/** The target reached, the energy balance behind it, the settings to get right. */
const ART = { intro: TrendArt, math: BalanceArt, tips: TuneArt };

/**
 * The calorie goal quiz, for visitors. `status` is the unresolved session read, so this renders
 * inside <Suspense>. Signed-in users (including right after signing in on the last slide) are sent home.
 */
export function CalorieQuiz({ status }: { status: Promise<CalorieQuizStatus> }) {
  const s = use(status);
  const router = useRouter();
  useEffect(() => {
    if (!s.signedIn) return;
    steps.write(null);
    router.replace("/");
  }, [s.signedIn, router]);
  if (s.signedIn) return <QuizFallback />;
  return <Slides providers={s.providers} />;
}

function Slides({ providers }: { providers: CalorieQuizStatus["providers"] }) {
  const t = useTranslations("CalorieQuiz");
  const tq = useTranslations("Quiz");
  const [state, update] = useTdeeState();
  const comp = useMemo(() => compute(state), [state]);

  const primaryLabel = (id: SlideId) =>
    id === "intro" ? t("getStarted") : id === "tips" ? t("letsGo") : id === "goal" ? t("seeTarget") : id === "result" ? t("keep") : tq("next");

  return (
    <QuizShell
      slides={SLIDES}
      chapters={CHAPTERS}
      steps={steps}
      eyebrow={t("eyebrow")}
      chapterName={(chapter) => t(`chapters.${chapter}`)}
      canAdvance={(id) => canAdvance(id, state, comp)}
      firstBlocked={firstBlockedStep(state, comp)}
      primaryLabel={primaryLabel}
      onNext={() => update(toQuickMode)}
      focusInput={["age", "height", "weight"]}
      renderSlide={(slide, { headingRef, go }) => {
        if (slide.kind === "info") {
          return (
            <InfoSlide
              title={t(`${slide.id}.title`)}
              body={t(`${slide.id}.body`)}
              points={t.raw(`${slide.id}.points`) as string[]}
              art={ART[slide.id]}
              headingRef={headingRef}
            />
          );
        }
        return (
          <>
            <SlideHeading headingRef={headingRef} title={t(`${slide.id}.title`)} body={slide.kind === "result" ? undefined : t(`${slide.id}.body`)} />
            <div className="mt-8">
              {slide.kind === "question" && <QuestionSlide id={slide.id} state={state} update={update} comp={comp} />}
              {slide.kind === "result" && <ResultSlide state={state} comp={comp} />}
              {slide.kind === "account" && <AccountSlide providers={providers} onStartOver={() => go(0)} />}
            </div>
          </>
        );
      }}
    />
  );
}
