"use client";

import { useTranslations } from "next-intl";
import { useNumberFormat } from "@/components/tdee/useNumberFormat";
import { useLocalDate } from "@/components/layout/useLocalDate";
import type { GoalDTO } from "@/lib/goals/summary";
import { kgToLb } from "@/lib/tdee/units";

/** Localized labels for a pinned goal, reusing the calculator's wording. */
export function useGoalFormat() {
  const t = useTranslations("Tdee");
  const n = useNumberFormat();
  const date = useLocalDate();

  const toUnit = (g: Pick<GoalDTO, "unit">, kg: number) => (g.unit === "imperial" ? kgToLb(kg) : kg);
  const unitLabel = (g: Pick<GoalDTO, "unit">) => (g.unit === "imperial" ? t("units.lb") : t("units.kg"));

  return {
    n,
    date,
    kcal: (v: number) => `${n.kcal(v)} ${t("units.kcal")}`,
    signedKcal: (v: number) => `${n.signed(v)} ${t("units.kcal")}`,
    /** e.g. "Cut · −0.5 %/wk" */
    goal: (g: Pick<GoalDTO, "goalPreset" | "ratePct">) => {
      const preset = t(`goal.presets.${g.goalPreset}`);
      return g.ratePct === 0 ? preset : `${preset} · ${t("results.perWeek", { rate: n.signedDec(g.ratePct, 2) })}`;
    },
    activity: (g: GoalDTO) => t(`activity.modes.${g.mode}.tab`),
    /** Weight in the unit system the goal was entered in. */
    weight: (g: GoalDTO) => `${n.dec(toUnit(g, g.weightKg))} ${unitLabel(g)}`,
    /** Weight difference shown in the reference goal's unit system. */
    weightDelta: (reference: GoalDTO, deltaKg: number) => `${n.signedDec(toUnit(reference, deltaKg))} ${unitLabel(reference)}`,
  };
}
