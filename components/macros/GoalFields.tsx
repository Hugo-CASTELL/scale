"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { NumberField, RadioGroup } from "@/components/tdee/fields";
import { useNumberFormat } from "@/components/tdee/useNumberFormat";
import type { MacroComputation } from "@/lib/macros/compute";
import type { MacroSource, MacroState } from "@/lib/macros/state";
import { kgToLb, lbToKg, type UnitSystem } from "@/lib/tdee/units";
import type { MacroUpdate } from "./useMacroState";

/** "72 kg" or "159 lb": a body weight in the unit it is shown in. */
export function useWeightLabel() {
  const t = useTranslations("Tdee.units");
  const n = useNumberFormat();
  return (kg: number, unit: UnitSystem) => (unit === "metric" ? `${n.dec(kg, 1)} ${t("kg")}` : `${n.dec(kgToLb(kg), 1)} ${t("lb")}`);
}

/** Converts a typed weight when the unit flips; leaves partial or invalid input alone. */
function convertWeight(raw: string, to: UnitSystem): string {
  const v = Number(raw.trim().replace(",", "."));
  if (raw.trim() === "" || !Number.isFinite(v)) return raw;
  return String(Math.round((to === "imperial" ? kgToLb(v) : lbToKg(v)) * 10) / 10);
}

/**
 * Where the calorie goal comes from: the calculator's answers (when complete), or a goal and a
 * weight typed in here. Choosing "my own" the first time starts from the calculator's figures.
 */
export function GoalFields({
  state,
  update,
  comp,
  labels,
  missing,
}: {
  state: MacroState;
  update: MacroUpdate;
  comp: MacroComputation;
  labels: { legend: string; calculator: string; manual: string; manualDescription: string };
  /** Shown above the fields while the calculator has no goal yet. */
  missing?: ReactNode;
}) {
  const t = useTranslations("Macros.goal");
  const tu = useTranslations("Tdee.units");
  const n = useNumberFormat();
  const weightLabel = useWeightLabel();
  const calc = comp.calculator;

  const chooseSource = (source: MacroSource) =>
    update((s) => {
      if (source === "calculator" || !calc || s.kcal.trim() !== "" || s.weight.trim() !== "") return { ...s, source };
      const weight = calc.unit === "metric" ? calc.kg : kgToLb(calc.kg);
      return { ...s, source, unit: calc.unit, kcal: String(Math.round(calc.kcal)), weight: String(Math.round(weight * 10) / 10) };
    });

  return (
    <div className="grid gap-6">
      {calc ? (
        <RadioGroup
          legend={labels.legend}
          hideLegend
          name="macro-source"
          variant="cards"
          columns="grid-cols-1 sm:grid-cols-2"
          value={state.source}
          onChange={chooseSource}
          options={[
            { value: "calculator", label: labels.calculator, description: t("fromCalculatorAside", { kcal: n.kcal(calc.kcal), weight: weightLabel(calc.kg, calc.unit) }) },
            { value: "manual", label: labels.manual, description: labels.manualDescription },
          ]}
        />
      ) : (
        missing
      )}
      {comp.from === "manual" && (
        <div className="grid gap-5 sm:grid-cols-2 sm:items-start">
          <NumberField
            label={t("kcal")}
            unit={tu("kcalPerDay")}
            integer
            required
            value={state.kcal}
            onChange={(kcal) => update((s) => ({ ...s, kcal }))}
            error={comp.errors.kcal}
          />
          <div className="grid gap-2">
            <NumberField
              label={t("weight")}
              unit={state.unit === "metric" ? tu("kg") : tu("lb")}
              required
              value={state.weight}
              onChange={(weight) => update((s) => ({ ...s, weight }))}
              error={comp.errors.weight}
              info={t("weightInfo")}
            />
            <RadioGroup
              legend={tu("legend")}
              hideLegend
              name="macro-unit"
              value={state.unit}
              onChange={(unit) => update((s) => (s.unit === unit ? s : { ...s, unit, weight: convertWeight(s.weight, unit) }))}
              options={[
                { value: "metric", label: tu("kg") },
                { value: "imperial", label: tu("lb") },
              ]}
            />
          </div>
        </div>
      )}
    </div>
  );
}
