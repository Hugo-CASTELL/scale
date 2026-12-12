"use client";

import { useTranslations } from "next-intl";
import { useId } from "react";
import { RadioGroup } from "@/components/tdee/fields";
import type { Sex } from "@/lib/tdee/bmr";
import { VISUAL_BANDS, type BandId, type BodyFatMethod } from "@/lib/weights/bodyFat";

export type BodyFatChoice = "none" | BodyFatMethod;

/** A visual estimate: one of the bands, or a value of one's own ("custom"). */
export type VisualChoice = BandId | "custom";

export interface BodyFatValue {
  method: BodyFatChoice;
  /** What was typed, for a scale reading. */
  scale: string;
  /** The band picked for a visual estimate, null until one is. */
  band: VisualChoice | null;
  /** What was typed, for a custom visual estimate. */
  custom: string;
  /** Whose bands are shown. */
  sex: Sex;
}

/**
 * Optional body fat of the weigh-in: none, a visual estimate (a band described in words, or a
 * value of one's own for those the bands don't fit, such as very lean athletes) or a smart-scale
 * reading. What is sent is in the hidden inputs `bodyFatMethod` and `bodyFat`.
 */
export function BodyFatFields({
  value,
  onChange,
  invalid,
  errorId,
}: {
  value: BodyFatValue;
  onChange: (value: BodyFatValue) => void;
  invalid: boolean;
  errorId: string;
}) {
  const t = useTranslations("Dashboard.weight.form.bodyFat");
  const set = (patch: Partial<BodyFatValue>) => onChange({ ...value, ...patch });
  const bands = VISUAL_BANDS[value.sex];
  const sent =
    value.method === "scale" ? value.scale
    : value.method === "visual" && value.band === "custom" ? value.custom
    : value.method === "visual" ? (bands.find((b) => b.id === value.band)?.mid.toString() ?? "")
    : "";

  return (
    <div className="min-w-0 border-t border-line pt-4 lg:border-t-0 lg:pt-0">
      <input type="hidden" name="bodyFatMethod" value={value.method} />
      <input type="hidden" name="bodyFat" value={sent} />

      <div className="flex flex-wrap items-start gap-x-8 gap-y-3">
        <RadioGroup<BodyFatChoice>
          legend={t("legend")}
          name="bodyFatMethodChoice"
          value={value.method}
          onChange={(method) => set({ method })}
          options={(["none", "visual", "scale"] as const).map((m) => ({ value: m, label: t(`methods.${m}`) }))}
        />
        {value.method === "visual" && (
          <RadioGroup<Sex>
            legend={t("sex")}
            name="bodyFatSex"
            value={value.sex}
            // Bands differ between sexes: a band picked for one doesn't carry over (a custom value does).
            onChange={(sex) => set({ sex, band: value.band === "custom" ? "custom" : null })}
            options={(["male", "female"] as const).map((s) => ({ value: s, label: t(s) }))}
          />
        )}
      </div>

      {value.method === "scale" && (
        <PercentInput label={t("value")} hint={t("scaleHint")} value={value.scale} onChange={(scale) => set({ scale })} invalid={invalid} errorId={errorId} />
      )}

      {value.method === "visual" && (
        <div className="mt-4 grid gap-3">
          <RadioGroup<VisualChoice | "">
            legend={t("methods.visual")}
            hideLegend
            name="bodyFatBand"
            value={value.band ?? ""}
            onChange={(band) => set({ band: band || null })}
            hint={t("visualHint")}
            variant="cards"
            columns="sm:grid-cols-2 xl:grid-cols-3"
            compact
            options={[
              ...bands.map((b) => ({
                value: b.id,
                label: b.max === null ? t("bandOpen", { min: b.min }) : t("band", { min: b.min, max: b.max }),
                description: t(`bands.${value.sex}.${b.id}`),
              })),
              { value: "custom" as const, label: t("custom"), description: t("customDescription") },
            ]}
          />
          {value.band === "custom" && (
            <PercentInput
              label={t("customValue")}
              hint={t("customHint")}
              value={value.custom}
              onChange={(custom) => set({ custom })}
              invalid={invalid}
              errorId={errorId}
            />
          )}
        </div>
      )}
    </div>
  );
}

function PercentInput({
  label,
  hint,
  value,
  onChange,
  invalid,
  errorId,
}: {
  label: string;
  hint: string;
  value: string;
  onChange: (value: string) => void;
  invalid: boolean;
  errorId: string;
}) {
  const ids = { input: useId(), hint: useId() };
  return (
    <div className="mt-4">
      <label htmlFor={ids.input} className="caps text-ink-2">
        {label}
      </label>
      <div className="relative mt-1.5 max-w-48">
        <input
          id={ids.input}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={invalid}
          aria-describedby={[ids.hint, invalid ? errorId : ""].join(" ").trim()}
          className="input bg-paper pr-10"
        />
        <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-ink-2">
          %
        </span>
      </div>
      <p id={ids.hint} className="mt-2 text-sm text-ink-2">
        {hint}
      </p>
    </div>
  );
}
