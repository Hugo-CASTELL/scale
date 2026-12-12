"use client";

import { useTranslations } from "next-intl";
import { GoalFields } from "@/components/macros/GoalFields";
import { MacroSplit, MacroWarnings } from "@/components/macros/MacroResults";
import { useMacros } from "@/components/macros/useMacroState";
import { RadioGroup } from "@/components/tdee/fields";
import { useNumberFormat } from "@/components/tdee/useNumberFormat";
import { Link } from "@/i18n/navigation";
import { FAT_KG_PRESETS, FAT_KG_PRESET_IDS, PROTEIN_PRESETS, PROTEIN_PRESET_IDS } from "@/lib/macros/constants";
import { CHAPTERS, LAST_STEP, SLIDES, canAdvance, firstBlockedStep, type SlideId } from "@/lib/quiz/macros";
import { BalanceArt, InfoSlide, PlateArt } from "./InfoSlide";
import { DotList, QuizShell, SlideHeading, createStepStore } from "./QuizShell";

const steps = createStepStore("scale.quiz.macros.step", LAST_STEP);

const ART = { intro: BalanceArt, plate: PlateArt };

const primary =
  "focus-ring inline-flex min-h-12 w-full items-center justify-center gap-3 rounded-full bg-ink px-6 font-medium text-paper transition-transform hover:-translate-y-0.5";
const secondary =
  "focus-ring inline-flex min-h-12 w-full items-center justify-center rounded-full border border-line px-6 font-medium transition-colors hover:border-ink";

/**
 * The macros quiz: a calorie goal (from the calculator, or typed in), how the user trains and
 * eats, then their split. Answers go to the macros page's store, so the page opens on them.
 */
export function MacroQuiz() {
  const t = useTranslations("MacroQuiz");
  const tq = useTranslations("Quiz");
  const tm = useTranslations("Macros");
  const n = useNumberFormat();
  const { state, update, comp } = useMacros();

  const primaryLabel = (id: SlideId) =>
    id === "intro" ? t("getStarted") : id === "plate" ? t("letsGo") : id === "fat" ? t("seeSplit") : id === "result" ? t("keep") : tq("next");

  return (
    <QuizShell
      slides={SLIDES}
      chapters={CHAPTERS}
      steps={steps}
      eyebrow={t("eyebrow")}
      chapterName={(chapter) => t(`chapters.${chapter}`)}
      canAdvance={(id) => canAdvance(id, comp)}
      firstBlocked={firstBlockedStep(comp)}
      primaryLabel={primaryLabel}
      focusInput={["calories"]}
      renderSlide={(slide, { headingRef, go }) => {
        switch (slide.id) {
          case "intro":
          case "plate":
            return (
              <InfoSlide
                title={t(`${slide.id}.title`)}
                body={t(`${slide.id}.body`)}
                points={t.raw(`${slide.id}.points`) as string[]}
                art={ART[slide.id]}
                headingRef={headingRef}
              />
            );

          case "calories":
            return (
              <>
                <SlideHeading headingRef={headingRef} title={t("calories.title")} body={t("calories.body")} />
                <div className="mt-8">
                  <GoalFields
                    state={state}
                    update={update}
                    comp={comp}
                    labels={{
                      legend: tm("goal.sourceLegend"),
                      calculator: t("calories.fromCalculator"),
                      manual: t("calories.manual"),
                      manualDescription: t("calories.manualDescription"),
                    }}
                    missing={
                      <p className="rounded-[18px] border border-line p-4 text-sm text-ink-2 sm:p-5">
                        {t("calories.missing")}{" "}
                        <Link href="/quiz/calories" className="focus-ring rounded font-medium text-accent underline-offset-4 hover:underline">
                          {t("calories.quizLink")} →
                        </Link>
                      </p>
                    }
                  />
                </div>
              </>
            );

          case "training":
            return (
              <>
                <SlideHeading headingRef={headingRef} title={t("training.title")} body={t("training.body")} />
                <div className="mt-8">
                  <RadioGroup
                    legend={tm("protein.presetsLegend")}
                    hideLegend
                    name="protein-preset"
                    variant="cards"
                    compact
                    value={state.proteinPreset}
                    onChange={(proteinPreset) => update((s) => ({ ...s, proteinPreset }))}
                    options={PROTEIN_PRESET_IDS.map((id) => ({
                      value: id,
                      label: tm(`protein.presets.${id}.label`),
                      description: t(`training.descriptions.${id}`),
                      aside: tm("protein.perKg", { value: n.dec(PROTEIN_PRESETS[id], 1) }),
                    }))}
                  />
                </div>
              </>
            );

          case "fat":
            return (
              <>
                <SlideHeading headingRef={headingRef} title={t("fat.title")} body={t("fat.body")} />
                <div className="mt-8">
                  <RadioGroup
                    legend={tm("fat.legend")}
                    hideLegend
                    name="fat-kg-preset"
                    variant="cards"
                    compact
                    // A share of calories or a custom amount, set on the page, shows no preset as chosen.
                    value={state.fatBy === "perKg" ? state.fatKgPreset : "custom"}
                    onChange={(fatKgPreset) => update((s) => ({ ...s, fatBy: "perKg", fatKgPreset }))}
                    options={FAT_KG_PRESET_IDS.map((id) => ({
                      value: id,
                      label: tm(`fat.kgPresets.${id}.label`),
                      description: t(`fat.descriptions.${id}`),
                      aside: tm("fat.perKg", { value: n.dec(FAT_KG_PRESETS[id], 1) }),
                    }))}
                  />
                </div>
              </>
            );

          case "result":
            return (
              <>
                <SlideHeading headingRef={headingRef} title={t("result.title")} />
                <div className="mt-8">
                  {comp.kcal !== null && (
                    <div className="rounded-[24px] bg-panel p-6 text-panel-ink">
                      <p className="flex items-baseline gap-2">
                        <span className="font-display text-[clamp(2.75rem,12vw,3.75rem)] leading-none font-semibold tracking-[-0.05em] tabular-nums">{n.kcal(comp.kcal)}</span>
                        <span className="text-panel-ink-2">{tm("results.kcalPerDay")}</span>
                      </p>
                      <div className="mt-6 border-t border-panel-line pt-5">
                        <MacroSplit comp={comp} />
                      </div>
                      <MacroWarnings comp={comp} />
                    </div>
                  )}
                  <p className="mt-6 leading-relaxed">{t("result.next")}</p>
                </div>
              </>
            );

          case "next":
            return (
              <>
                <SlideHeading headingRef={headingRef} title={t("next.title")} body={t("next.body")} />
                <div className="mt-8">
                  <DotList points={t.raw("next.points") as string[]} />
                  <div className="mt-10 grid gap-4">
                    <Link href="/macros" className={primary}>
                      {t("next.macros")}
                      <span aria-hidden="true">→</span>
                    </Link>
                    <Link href="/tdee" className={secondary}>
                      {t("next.calculator")}
                    </Link>
                  </div>
                  <p className="mt-8 text-center">
                    <button type="button" onClick={() => go(0)} className="focus-ring rounded text-sm text-ink-2 underline underline-offset-4 hover:text-ink">
                      {t("next.startOver")}
                    </button>
                  </p>
                </div>
              </>
            );
        }
      }}
    />
  );
}
