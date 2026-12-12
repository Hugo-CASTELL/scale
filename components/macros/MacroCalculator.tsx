"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { NumberField, RadioGroup, Section } from "@/components/tdee/fields";
import { useNumberFormat } from "@/components/tdee/useNumberFormat";
import { Link } from "@/i18n/navigation";
import { FAT_BY, FAT_KG_PRESETS, FAT_KG_PRESET_OPTIONS, FAT_PCT_PRESETS, FAT_PCT_PRESET_OPTIONS, MACRO_PRIORITY, PROTEIN_PRESETS, PROTEIN_PRESET_OPTIONS } from "@/lib/macros/constants";
import { kgToLb } from "@/lib/tdee/units";
import { GoalFields } from "./GoalFields";
import { MACRO_TONE, MacroResults, MobileMacroBar, PriorityTag } from "./MacroResults";
import { useMacros } from "./useMacroState";

/** Shortcut links to find a calorie goal. */
export function GoalLinks({ children }: { children: ReactNode }) {
  const t = useTranslations("Macros.goal");
  const link = "focus-ring rounded font-medium text-accent underline-offset-4 hover:underline";
  return (
    <div className="rounded-[18px] border border-line p-4 text-sm sm:p-5">
      <p className="text-ink-2">{children}</p>
      <p className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
        <Link href="/quiz/calories" className={link}>
          {t("quizLink")} →
        </Link>
        <Link href="/tdee" className={link}>
          {t("calculatorLink")} →
        </Link>
      </p>
    </div>
  );
}

/** Why protein, then fat, then carbs: the order the split is given out in. */
function PriorityNote() {
  const t = useTranslations("Macros");
  return (
    <section aria-labelledby="macro-priority" className="mb-10">
      <h2 id="macro-priority" className="caps text-ink-2">
        {t("priority.title")}
      </h2>
      <ol className="mt-4 grid gap-3 sm:grid-cols-3">
        {MACRO_PRIORITY.map((m) => (
          <li key={m} className="rounded-[18px] border border-line p-4">
            <p className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-2 font-display text-lg font-semibold tracking-[-0.01em]">
                <span aria-hidden="true" className={`size-2.5 rounded-full ${MACRO_TONE[m] === "bg-panel-ink" ? "bg-ink" : MACRO_TONE[m]}`} />
                {t(`results.macros.${m}`)}
              </span>
              <PriorityTag macro={m} />
            </p>
            <p className="mt-2 text-sm leading-relaxed text-ink-2">{t(`priority.items.${m}`)}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

/**
 * The macros page: calorie goal, protein, then fat and carbs on the left; the split in a sticky
 * panel on the right (desktop), like the TDEE calculator. `header` and `footer` are server-rendered.
 */
export function MacroCalculator({ header, footer }: { header: ReactNode; footer: ReactNode }) {
  const t = useTranslations("Macros");
  const n = useNumberFormat();
  const { state, update, comp } = useMacros();

  // Choosing "custom" starts from the preset that was selected, so the numbers don't jump.
  const proteinPerKgNow = comp.proteinPerKg ?? PROTEIN_PRESETS.active;
  const customProteinHint =
    comp.unit === "imperial" && comp.proteinPerKg !== null ? t("protein.perLb", { value: n.dec(comp.proteinPerKg / kgToLb(1), 2) }) : undefined;

  return (
    <div className="grid gap-10 pb-20 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-14 lg:pb-0 xl:grid-cols-[minmax(0,1fr)_26rem]">
      <div className="min-w-0">
        {header}
        <PriorityNote />
        <form onSubmit={(e) => e.preventDefault()} noValidate>
          <Section index={1} title={t("goal.legend")} info={t("goal.info")}>
            <GoalFields
              state={state}
              update={update}
              comp={comp}
              labels={{ legend: t("goal.sourceLegend"), calculator: t("goal.fromCalculator"), manual: t("goal.manual"), manualDescription: t("goal.manualAside") }}
              missing={<GoalLinks>{t("goal.missing")}</GoalLinks>}
            />
          </Section>

          <Section index={2} title={t("protein.legend")} info={t("protein.info")} aside={<PriorityTag macro="protein" />}>
            <div className="grid gap-6">
              <RadioGroup
                legend={t("protein.presetsLegend")}
                name="protein-preset"
                variant="cards"
                columns="grid-cols-1 gap-1.5"
                compact
                value={state.proteinPreset}
                onChange={(proteinPreset) =>
                  update((s) => ({ ...s, proteinPreset, proteinPerKg: proteinPreset === "custom" && s.proteinPreset !== "custom" ? String(proteinPerKgNow) : s.proteinPerKg }))
                }
                options={PROTEIN_PRESET_OPTIONS.map((id) => ({
                  value: id,
                  label: t(`protein.presets.${id}.label`),
                  description: t(`protein.presets.${id}.description`),
                  aside: id === "custom" ? undefined : t("protein.perKg", { value: n.dec(PROTEIN_PRESETS[id], 1) }),
                }))}
              />
              {state.proteinPreset === "custom" && (
                <NumberField
                  className="sm:max-w-xs"
                  label={t("protein.custom")}
                  unit="g/kg"
                  value={state.proteinPerKg}
                  onChange={(proteinPerKg) => update((s) => ({ ...s, proteinPerKg }))}
                  error={comp.errors.proteinPerKg}
                  hint={customProteinHint}
                />
              )}
            </div>
          </Section>

          <Section index={3} title={t("fat.legend")} info={t("fat.info")} aside={<PriorityTag macro="fat" />}>
            <div className="grid gap-6">
              <RadioGroup
                legend={t("fat.byLegend")}
                name="fat-by"
                value={state.fatBy}
                onChange={(fatBy) => update((s) => ({ ...s, fatBy }))}
                options={FAT_BY.map((by) => ({ value: by, label: t(`fat.by.${by}`) }))}
              />
              {state.fatBy === "perKg" ? (
                <>
                  <RadioGroup
                    legend={t("fat.legend")}
                    hideLegend
                    name="fat-kg-preset"
                    variant="cards"
                    columns="grid-cols-1 gap-1.5"
                    compact
                    value={state.fatKgPreset}
                    onChange={(fatKgPreset) =>
                      update((s) => ({ ...s, fatKgPreset, fatPerKg: fatKgPreset === "custom" && s.fatKgPreset !== "custom" ? String(FAT_KG_PRESETS[s.fatKgPreset]) : s.fatPerKg }))
                    }
                    options={FAT_KG_PRESET_OPTIONS.map((id) => ({
                      value: id,
                      label: t(`fat.kgPresets.${id}.label`),
                      description: t(`fat.kgPresets.${id}.description`),
                      aside: id === "custom" ? undefined : t("fat.perKg", { value: n.dec(FAT_KG_PRESETS[id], 1) }),
                    }))}
                  />
                  {state.fatKgPreset === "custom" && (
                    <NumberField
                      className="sm:max-w-xs"
                      label={t("fat.customKg")}
                      unit="g/kg"
                      value={state.fatPerKg}
                      onChange={(fatPerKg) => update((s) => ({ ...s, fatPerKg }))}
                      error={comp.errors.fatPerKg}
                    />
                  )}
                </>
              ) : (
                <>
                  <RadioGroup
                    legend={t("fat.legend")}
                    hideLegend
                    name="fat-pct-preset"
                    variant="cards"
                    columns="grid-cols-1 gap-1.5"
                    compact
                    value={state.fatPctPreset}
                    onChange={(fatPctPreset) =>
                      update((s) => ({ ...s, fatPctPreset, fatPct: fatPctPreset === "custom" && s.fatPctPreset !== "custom" ? String(FAT_PCT_PRESETS[s.fatPctPreset]) : s.fatPct }))
                    }
                    options={FAT_PCT_PRESET_OPTIONS.map((id) => ({
                      value: id,
                      label: t(`fat.pctPresets.${id}.label`),
                      description: t(`fat.pctPresets.${id}.description`),
                      aside: id === "custom" ? undefined : t("fat.pct", { value: FAT_PCT_PRESETS[id] }),
                    }))}
                  />
                  {state.fatPctPreset === "custom" && (
                    <NumberField
                      className="sm:max-w-xs"
                      label={t("fat.customPct")}
                      unit="%"
                      integer
                      value={state.fatPct}
                      onChange={(fatPct) => update((s) => ({ ...s, fatPct }))}
                      error={comp.errors.fatPct}
                    />
                  )}
                  {comp.split && <p className="text-sm text-ink-2">{t("fat.pctResult", { value: n.dec(comp.split.fat.perKg, 2) })}</p>}
                </>
              )}
            </div>
          </Section>

          <Section index={4} title={t("carbs.legend")} info={t("carbs.info")} aside={<PriorityTag macro="carbs" />}>
            <p role="status" className="max-w-2xl text-lg leading-relaxed text-ink-2">
              {!comp.split
                ? t("carbs.incomplete")
                : comp.split.carbs.grams < 0.5
                  ? t("carbs.none")
                  : t("carbs.body", { grams: n.kcal(comp.split.carbs.grams), pct: n.dec(comp.split.carbs.pct, 0) })}
            </p>
          </Section>
        </form>
        <div className="hidden lg:block">{footer}</div>
      </div>
      <div className="lg:sticky lg:top-20 lg:mt-16 lg:max-h-[calc(100dvh-6rem)] lg:self-start lg:overflow-y-auto lg:overscroll-contain lg:rounded-[24px] lg:[scrollbar-width:thin]">
        <MacroResults state={state} comp={comp} />
      </div>
      <div className="lg:hidden">{footer}</div>
      <MobileMacroBar comp={comp} />
    </div>
  );
}
