"use client";

import { useTranslations } from "next-intl";
import { GOAL_PRESETS, GOAL_PRESET_OPTIONS, signedRate } from "@/lib/tdee/goal";
import { kgToLb } from "@/lib/tdee/units";
import { Checkbox, NumberField, RadioGroup, Section } from "./fields";
import type { SectionProps } from "./types";
import { useNumberFormat } from "./useNumberFormat";

export function GoalAdjustment({ state, update, comp }: SectionProps) {
  const t = useTranslations("Tdee");
  const n = useNumberFormat();
  const kg = comp.body?.kg ?? null;

  const rateLabel = (pct: number) => t("goal.presetRate", { rate: n.signedDec(pct, 2) });

  let rateHint: string | undefined;
  if (state.goalPreset === "custom" && kg !== null && !comp.errors.rate && comp.ratePct !== 0) {
    const changeKg = (kg * comp.ratePct) / 100;
    const change =
      state.unit === "metric"
        ? `${n.signedDec(changeKg, 2)} ${t("units.kg")}`
        : `${n.signedDec(kgToLb(changeKg), 2)} ${t("units.lb")}`;
    rateHint = t("goal.rateResult", { change, delta: n.signed(comp.goalDelta) });
  }

  return (
    <Section index={3} title={t("goal.legend")} info={t("goal.info")}>
      <div className="grid gap-6">
        <RadioGroup
          legend={t("goal.presetsLegend")}
          name="goal-preset"
          variant="cards"
          columns="grid-cols-1 gap-1.5"
          compact
          value={state.goalPreset}
          onChange={(goalPreset) => update((s) => ({ ...s, goalPreset }))}
          options={GOAL_PRESET_OPTIONS.map((id) => ({
            value: id,
            label: t(`goal.presets.${id}`),
            aside:
              id === "custom"
                ? t("goal.presetCustom")
                : id === "maintain"
                  ? t("goal.presetMaintain")
                  : rateLabel(signedRate(GOAL_PRESETS[id].goal, GOAL_PRESETS[id].rate)),
          }))}
        />
        {state.goalPreset === "custom" && (
          <div className="grid gap-6 sm:grid-cols-2 sm:items-start">
            <RadioGroup
              legend={t("goal.direction")}
              name="goal-direction"
              value={state.goal}
              onChange={(goal) => update((s) => ({ ...s, goal }))}
              options={(["cut", "bulk"] as const).map((g) => ({ value: g, label: t(`goal.options.${g}`) }))}
            />
            <NumberField
              label={t("goal.rate")}
              unit={t("units.percentPerWeek")}
              value={state.rate}
              onChange={(r) => update((s) => ({ ...s, rate: r }))}
              error={comp.errors.rate}
              info={t("goal.rateInfo")}
              hint={rateHint}
            />
          </div>
        )}
        <div className="grid gap-4">
          <Checkbox
            label={t("goal.override.toggle")}
            checked={state.useOverride}
            onChange={(useOverride) => update((s) => ({ ...s, useOverride }))}
            info={t("goal.override.info")}
          />
          {state.useOverride && (
            <div className="grid gap-5 border-l-2 border-line pl-5 sm:grid-cols-2 sm:items-end">
              <RadioGroup
                legend={t("goal.override.legend")}
                hideLegend
                name="override-sign"
                value={state.overrideSign}
                onChange={(overrideSign) => update((s) => ({ ...s, overrideSign }))}
                options={[
                  { value: "add", label: `+ ${t("goal.override.add")}` },
                  { value: "subtract", label: `− ${t("goal.override.subtract")}` },
                ]}
              />
              <NumberField
                label={t("goal.override.amount")}
                unit={t("units.kcalPerDay")}
                integer
                value={state.overrideKcal}
                onChange={(overrideKcal) => update((s) => ({ ...s, overrideKcal }))}
                error={comp.errors.overrideKcal}
              />
            </div>
          )}
        </div>
      </div>
    </Section>
  );
}
