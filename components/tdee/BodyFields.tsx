"use client";

import { useTranslations } from "next-intl";
import { parseNumber } from "@/lib/tdee/compute";
import type { TdeeState } from "@/lib/tdee/state";
import { cmToFtIn, ftInToCm, kgToLb, lbToKg, type UnitSystem } from "@/lib/tdee/units";
import { Checkbox, NumberField, RadioGroup, Section, useErrorMessage } from "./fields";
import { InfoTip } from "./InfoTip";
import type { SectionProps } from "./types";

const round1 = (n: number) => String(Math.round(n * 10) / 10);

/** Switches the unit system, converting the weight and height already entered. */
export function convertUnits(s: TdeeState, unit: UnitSystem): TdeeState {
  if (s.unit === unit) return s;
  const w = parseNumber(s.weight);
  const weight = w === null ? s.weight : round1(unit === "imperial" ? kgToLb(w) : lbToKg(w));
  if (unit === "imperial") {
    const cm = parseNumber(s.heightCm);
    const ftIn = cm === null ? null : cmToFtIn(cm);
    return {
      ...s,
      unit,
      weight,
      heightFt: ftIn ? String(ftIn.ft) : s.heightFt,
      heightIn: ftIn ? String(ftIn.inch) : s.heightIn,
    };
  }
  const ft = parseNumber(s.heightFt);
  const inch = parseNumber(s.heightIn) ?? 0;
  return { ...s, unit, weight, heightCm: ft === null ? s.heightCm : String(Math.round(ftInToCm(ft, inch))) };
}

export function BodyFields({ state, update, comp }: SectionProps) {
  const t = useTranslations("Tdee");
  const errorMessage = useErrorMessage();
  const katch = state.useBodyFat;
  const notUsed = katch ? t("body.notUsed") : undefined;
  const heightError = errorMessage(comp.errors.height);

  return (
    <Section
      index={1}
      title={t("body.legend")}
      aside={
        <RadioGroup
          legend={t("units.legend")}
          hideLegend
          name="unit"
          value={state.unit}
          onChange={(unit) => update((s) => convertUnits(s, unit))}
          options={[
            { value: "metric", label: t("units.metric"), aside: "kg · cm" },
            { value: "imperial", label: t("units.imperial"), aside: "lb · ft" },
          ]}
        />
      }
    >
      <div className="grid gap-6">
        <RadioGroup
          legend={t("body.sex.label")}
          name="sex"
          value={state.sex}
          onChange={(sex) => update((s) => ({ ...s, sex }))}
          info={t("body.sex.info")}
          hint={notUsed}
          options={[
            { value: "male", label: t("body.sex.male") },
            { value: "female", label: t("body.sex.female") },
          ]}
        />
        <div className="grid gap-6 sm:grid-cols-3">
          <NumberField
            label={t("body.age.label")}
            unit={t("units.years")}
            integer
            required={!katch}
            value={state.age}
            onChange={(age) => update((s) => ({ ...s, age }))}
            error={comp.errors.age}
            info={t("body.age.info")}
            hint={notUsed}
          />
          <NumberField
            label={t("body.weight.label")}
            unit={state.unit === "metric" ? t("units.kg") : t("units.lb")}
            required
            value={state.weight}
            onChange={(weight) => update((s) => ({ ...s, weight }))}
            error={comp.errors.weight}
            info={t("body.weight.info")}
          />
          {state.unit === "metric" ? (
            <NumberField
              label={t("body.height.label")}
              unit={t("units.cm")}
              required
              value={state.heightCm}
              onChange={(heightCm) => update((s) => ({ ...s, heightCm }))}
              error={comp.errors.height}
              info={t("body.height.info")}
            />
          ) : (
            <fieldset aria-describedby={heightError ? "height-imperial-error" : undefined} className="min-w-0">
              <legend className="caps float-left mr-2 mb-2 leading-5 text-ink-2">{t("body.height.label")}</legend>
              <InfoTip field={t("body.height.label")}>{t("body.height.info")}</InfoTip>
              <div className="clear-left grid grid-cols-2 gap-2">
                <ImperialPart
                  label={t("body.height.feet")}
                  unit={t("units.ft")}
                  value={state.heightFt}
                  invalid={!!heightError}
                  onChange={(heightFt) => update((s) => ({ ...s, heightFt }))}
                />
                <ImperialPart
                  label={t("body.height.inches")}
                  unit={t("units.in")}
                  value={state.heightIn}
                  invalid={!!heightError}
                  onChange={(heightIn) => update((s) => ({ ...s, heightIn }))}
                />
              </div>
              {heightError && (
                <p id="height-imperial-error" className="mt-1.5 text-sm font-medium text-alert">
                  {heightError}
                </p>
              )}
            </fieldset>
          )}
        </div>
        <Checkbox
          label={t("body.bodyFatToggle.label")}
          checked={state.useBodyFat}
          onChange={(useBodyFat) => update((s) => ({ ...s, useBodyFat }))}
          info={t("body.bodyFatToggle.info")}
        />
        {state.useBodyFat && (
          <Checkbox
            label={t("body.athlete.label")}
            checked={state.athlete}
            onChange={(athlete) => update((s) => ({ ...s, athlete }))}
            info={t("body.athlete.info")}
          />
        )}
        {state.useBodyFat && (
          <NumberField
            className="sm:max-w-[calc((100%-3rem)/3)]"
            label={t("body.bodyFat.label")}
            unit={t("units.percent")}
            required
            value={state.bodyFat}
            onChange={(bodyFat) => update((s) => ({ ...s, bodyFat }))}
            error={comp.errors.bodyFat}
            info={t("body.bodyFat.info")}
          />
        )}
      </div>
    </Section>
  );
}

function ImperialPart({ label, unit, value, invalid, onChange }: { label: string; unit: string; value: string; invalid: boolean; onChange: (v: string) => void }) {
  return (
    <label className="relative block">
      <span className="sr-only">{label}</span>
      <input
        type="text"
        inputMode="numeric"
        autoComplete="off"
        value={value}
        aria-invalid={invalid || undefined}
        onChange={(e) => onChange(e.target.value)}
        className="input pr-10"
      />
      <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-sm text-ink-2">
        {unit}
      </span>
    </label>
  );
}
