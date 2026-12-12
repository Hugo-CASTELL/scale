"use client";

import { useTranslations } from "next-intl";
import { convertUnits } from "@/components/tdee/BodyFields";
import { NumberField, RadioGroup } from "@/components/tdee/fields";
import type { SectionProps } from "@/components/tdee/types";
import { useNumberFormat } from "@/components/tdee/useNumberFormat";
import { ACTIVITY_LEVELS } from "@/lib/tdee/constants";
import { PRESET_IDS } from "@/lib/tdee/goal";

type QuestionId = "units" | "sex" | "age" | "height" | "weight" | "activity" | "goal";

/**
 * One quick-mode question. The slide title is the question, so single-control slides hide their
 * legend from sight (screen readers still get it). Labels and info texts come from the calculator.
 */
export function QuestionSlide({ id, state, update, comp }: SectionProps & { id: QuestionId }) {
  const t = useTranslations("Tdee");
  const ts = useTranslations("CalorieQuiz");
  const n = useNumberFormat();

  switch (id) {
    case "units":
      return (
        <RadioGroup
          legend={t("units.legend")}
          hideLegend
          name="unit"
          variant="cards"
          value={state.unit}
          onChange={(unit) => update((s) => convertUnits(s, unit))}
          options={[
            { value: "metric", label: t("units.metric"), aside: "kg · cm" },
            { value: "imperial", label: t("units.imperial"), aside: "lb · ft · in" },
          ]}
        />
      );

    case "sex":
      return (
        <RadioGroup
          legend={t("body.sex.label")}
          hideLegend
          name="sex"
          variant="cards"
          value={state.sex}
          onChange={(sex) => update((s) => ({ ...s, sex }))}
          options={[
            { value: "female", label: t("body.sex.female") },
            { value: "male", label: t("body.sex.male") },
          ]}
        />
      );

    case "age":
      return (
        <NumberField
          label={t("body.age.label")}
          unit={t("units.years")}
          integer
          required
          value={state.age}
          onChange={(age) => update((s) => ({ ...s, age }))}
          error={comp.errors.age}
          info={t("body.age.info")}
        />
      );

    case "weight":
      return (
        <NumberField
          label={t("body.weight.label")}
          unit={state.unit === "metric" ? t("units.kg") : t("units.lb")}
          required
          value={state.weight}
          onChange={(weight) => update((s) => ({ ...s, weight }))}
          error={comp.errors.weight}
          info={t("body.weight.info")}
        />
      );

    case "height":
      return state.unit === "metric" ? (
        <NumberField
          label={t("body.height.label")}
          unit={t("units.cm")}
          integer
          required
          value={state.heightCm}
          onChange={(heightCm) => update((s) => ({ ...s, heightCm }))}
          error={comp.errors.height}
          info={t("body.height.info")}
        />
      ) : (
        <div className="grid grid-cols-2 items-start gap-3">
          <NumberField
            label={t("body.height.feet")}
            unit={t("units.ft")}
            integer
            required
            value={state.heightFt}
            onChange={(heightFt) => update((s) => ({ ...s, heightFt }))}
            error={comp.errors.height}
          />
          <NumberField
            label={t("body.height.inches")}
            unit={t("units.in")}
            integer
            value={state.heightIn}
            onChange={(heightIn) => update((s) => ({ ...s, heightIn }))}
          />
        </div>
      );

    case "activity":
      return (
        <div className="grid gap-6">
          <RadioGroup
            legend={t("activity.quick.by.legend")}
            name="quickBy"
            value={state.quickBy}
            onChange={(quickBy) => update((s) => ({ ...s, quickBy }))}
            options={[
              { value: "level", label: t("activity.quick.by.level") },
              { value: "steps", label: t("activity.quick.by.steps") },
            ]}
          />
          {state.quickBy === "level" ? (
            <RadioGroup
              legend={t("activity.quick.legend")}
              hideLegend
              name="level"
              variant="cards"
              compact
              value={state.level}
              onChange={(level) => update((s) => ({ ...s, level }))}
              options={ACTIVITY_LEVELS.map((level) => ({
                value: level,
                label: t(`activity.quick.levels.${level}.label`),
                description: t(`activity.quick.levels.${level}.description`),
              }))}
            />
          ) : (
            <NumberField
              label={t("activity.steps.label")}
              unit={t("units.steps")}
              integer
              required
              value={state.steps}
              onChange={(steps) => update((s) => ({ ...s, steps }))}
              error={comp.errors.steps}
              info={t("activity.quick.stepsInfo")}
              hint={comp.quickLevel ? ts("activity.steps", { level: t(`activity.quick.levels.${comp.quickLevel}.label`) }) : undefined}
            />
          )}
        </div>
      );

    case "goal":
      return (
        <RadioGroup
          legend={t("goal.presetsLegend")}
          hideLegend
          name="goalPreset"
          variant="cards"
          compact
          value={state.goalPreset}
          onChange={(goalPreset) => update((s) => ({ ...s, goalPreset }))}
          options={PRESET_IDS.map((id) => {
            const scenario = comp.scenarios.find((sc) => sc.id === id);
            return {
              value: id,
              label: t(`goal.presets.${id}`),
              description: ts(`goal.descriptions.${id}`),
              aside: scenario ? ts("goal.perDay", { kcal: n.kcal(scenario.target) }) : undefined,
            };
          })}
        />
      );
  }
}
