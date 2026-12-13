"use client";

import { useFormatter, useTranslations, type DateTimeFormatOptions } from "next-intl";
import type { PortionUnit } from "@/lib/foods/nutrients";
import { addDays } from "@/lib/diary/day";

/** Number, time and day formatting of the diary, in the reader's language. */
export function useDiaryFormat() {
  const format = useFormatter();
  const t = useTranslations("Diary");

  const kcal = (value: number) => format.number(value, { maximumFractionDigits: 0 });
  /** Grams of a macro: one decimal below 10 g, whole above. */
  const grams = (value: number) => format.number(value, { maximumFractionDigits: value < 10 ? 1 : 0 });
  const quantity = (value: number) => format.number(value, { maximumFractionDigits: 2 });
  /** A minute of the day as a clock time (24 h or 12 h, as the language does). */
  const time = (minute: number) =>
    format.dateTime(new Date(Date.UTC(2000, 0, 1, Math.floor(minute / 60), minute % 60)), { hour: "numeric", minute: "2-digit", timeZone: "UTC" });
  const date = (day: string, options: DateTimeFormatOptions = { dateStyle: "medium" }) =>
    format.dateTime(new Date(`${day}T00:00:00Z`), { ...options, timeZone: "UTC" });

  return {
    kcal,
    grams,
    quantity,
    time,
    date,
    /** "Today", "Yesterday", or the weekday and date (with the year when it isn't this one). */
    dayLabel(day: string, today: string) {
      if (day === today) return t("day.today");
      if (day === addDays(today, -1)) return t("day.yesterday");
      const sameYear = day.slice(0, 4) === today.slice(0, 4);
      return date(day, { weekday: "long", day: "numeric", month: "long", ...(sameYear ? {} : { year: "numeric" }) });
    },
    /** "150 g", "1.5 servings". */
    portion(value: number, unit: PortionUnit) {
      return unit === "serving" ? `${quantity(value)} ${t("units.serving", { count: value })}` : `${quantity(value)} ${t(`units.${unit}`)}`;
    },
    /** A macro in grams, or a dash when unknown. */
    macro(value: number | null) {
      return value === null ? t("overview.unknown") : t("overview.grams", { value: grams(value) });
    },
    /** "P 10 · C 40 · F 12", dashes for unknown values. */
    macroLine(v: { protein: number | null; carbs: number | null; fat: number | null }) {
      const part = (key: "protein" | "carbs" | "fat") => `${t(`short.${key}`)} ${v[key] === null ? t("overview.unknown") : grams(v[key])}`;
      return [part("protein"), part("carbs"), part("fat")].join(" · ");
    },
  };
}

export type DiaryFormat = ReturnType<typeof useDiaryFormat>;
