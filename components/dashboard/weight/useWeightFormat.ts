"use client";

import { useFormatter, useTranslations, type DateTimeFormatOptions } from "next-intl";
import { useNumberFormat } from "@/components/tdee/useNumberFormat";
import { kgToLb, type UnitSystem } from "@/lib/tdee/units";
import type { BodyFatMethod } from "@/lib/weights/bodyFat";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Localized weights (in the reader's unit system) and calendar days. */
export function useWeightFormat(unit: UnitSystem) {
  const t = useTranslations("Tdee.units");
  const format = useFormatter();
  const n = useNumberFormat();
  const label = unit === "imperial" ? t("lb") : t("kg");
  const toUnit = (kg: number) => (unit === "imperial" ? kgToLb(kg) : kg);

  return {
    n,
    unitLabel: label,
    toUnit,
    /** e.g. "72.4 kg" */
    weight: (kg: number) => `${n.dec(toUnit(kg))} ${label}`,
    /** Bare number in the unit, for inputs: "72.4" */
    weightValue: (kg: number) => String(Math.round(toUnit(kg) * 10) / 10),
    /** Signed change, e.g. "−0.42 kg" (kg get two decimals: a weekly rate is small). */
    change: (kg: number) => `${n.signedDec(toUnit(kg), unit === "imperial" ? 1 : 2)} ${label}`,
    /** Body fat, e.g. "18.4%"; a visual estimate reads "≈16%". */
    bodyFat: (pct: number, method: BodyFatMethod) =>
      `${method === "visual" ? "≈" : ""}${format.number(pct / 100, { style: "percent", maximumFractionDigits: 1 })}`,
    /**
     * A calendar day (day number). Days are UTC midnights, so they are formatted in UTC: the
     * date the user picked, whatever their time zone.
     */
    day: (day: number, style: DateTimeFormatOptions = { dateStyle: "medium" }) =>
      format.dateTime(new Date(day * DAY_MS), { ...style, timeZone: "UTC" }),
  };
}

export type WeightFormat = ReturnType<typeof useWeightFormat>;
