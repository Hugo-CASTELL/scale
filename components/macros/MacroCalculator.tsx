"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { NumberField, RadioGroup, Section } from "@/components/tdee/fields";
import { useNumberFormat } from "@/components/tdee/useNumberFormat";
import { Link } from "@/i18n/navigation";
import { FAT_PRESETS, FAT_PRESET_OPTIONS, PROTEIN_PRESETS, PROTEIN_PRESET_OPTIONS } from "@/lib/macros/constants";
import { kgToLb } from "@/lib/tdee/units";
import { GoalFields } from "./GoalFields";
import { MacroResults, MobileMacroBar } from "./MacroResults";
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
  const fatPctNow = comp.fatPct ?? FAT_PRESETS.balanced;
  const customProteinHint =
    comp.unit === "imperial" && comp.proteinPerKg !== null ? t("protein.perLb", { value: n.dec(comp.proteinPerKg / kgToLb(1), 2) }) : undefined;

  return (
    <div className="grid gap-10 pb-20 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-14 lg:pb-0 xl:grid-cols-[minmax(0,1fr)_26rem]">
      <div className="min-w-0">
        {header}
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

          <Section index={2} title={t("protein.legend")} info={t("protein.info")}>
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

          <Section index={3} title={t("fat.legend")} info={t("fat.info")}>
            <div className="grid gap-6">
              <RadioGroup
                legend={t("fat.presetsLegend")}
                name="fat-preset"
                variant="cards"
                columns="grid-cols-1 gap-1.5"
                compact
                value={state.fatPreset}
                onChange={(fatPreset) =>
                  update((s) => ({ ...s, fatPreset, fatPct: fatPreset === "custom" && s.fatPreset !== "custom" ? String(fatPctNow) : s.fatPct }))
                }
                options={FAT_PRESET_OPTIONS.map((id) => ({
                  value: id,
                  label: t(`fat.presets.${id}.label`),
                  description: t(`fat.presets.${id}.description`),
                  aside: id === "custom" ? undefined : t("fat.pct", { value: FAT_PRESETS[id] }),
                }))}
              />
              {state.fatPreset === "custom" && (
                <NumberField
                  className="sm:max-w-xs"
                  label={t("fat.custom")}
                  unit="%"
                  integer
                  value={state.fatPct}
                  onChange={(fatPct) => update((s) => ({ ...s, fatPct }))}
                  error={comp.errors.fatPct}
                  hint={comp.split ? t("fat.carbsHint", { pct: n.dec(comp.split.carbs.pct, 0) }) : undefined}
                />
              )}
            </div>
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
