"use client";

import { useTranslations } from "next-intl";
import { useId } from "react";
import { MIN_DAY } from "@/lib/diary/day";
import type { MacroTotals, PortionUnit } from "@/lib/foods/nutrients";
import { useDiaryFormat } from "./format";

/** Shared pieces of the diary's forms. */

export const primaryButton =
  "focus-ring inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-ink px-6 font-medium text-paper transition-opacity disabled:opacity-60";
export const secondaryButton =
  "focus-ring inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-line px-5 font-medium transition-colors hover:border-ink disabled:opacity-60";

/** The day and time an entry is placed at. */
export function WhenFields({
  date,
  time,
  today,
  onDate,
  onTime,
  invalid,
  errorId,
}: {
  date: string;
  time: string;
  today: string;
  onDate: (value: string) => void;
  onTime: (value: string) => void;
  invalid?: "date" | "time" | null;
  errorId?: string;
}) {
  const t = useTranslations("Diary.editor");
  const ids = { date: useId(), time: useId() };
  return (
    <div className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] gap-3">
      <div className="min-w-0">
        <label htmlFor={ids.date} className="caps text-ink-2">
          {t("date")}
        </label>
        <input
          id={ids.date}
          type="date"
          required
          min={MIN_DAY}
          max={today}
          value={date}
          onChange={(e) => onDate(e.target.value)}
          aria-invalid={invalid === "date"}
          aria-describedby={invalid === "date" ? errorId : undefined}
          className="input mt-1.5"
        />
      </div>
      <div className="min-w-0">
        <label htmlFor={ids.time} className="caps text-ink-2">
          {t("time")}
        </label>
        <input
          id={ids.time}
          type="time"
          required
          value={time}
          onChange={(e) => onTime(e.target.value)}
          aria-invalid={invalid === "time"}
          aria-describedby={invalid === "time" ? errorId : undefined}
          className="input mt-1.5"
        />
      </div>
    </div>
  );
}

/** A quantity and the unit it's in (g or ml, and servings when their size is known). */
export function PortionFields({
  quantity,
  unit,
  units,
  servingHint,
  onQuantity,
  onUnit,
  invalid,
  errorId,
}: {
  quantity: string;
  unit: PortionUnit;
  units: PortionUnit[];
  servingHint?: string | null;
  onQuantity: (value: string) => void;
  onUnit: (value: PortionUnit) => void;
  invalid?: boolean;
  errorId?: string;
}) {
  const t = useTranslations("Diary");
  const ids = { quantity: useId(), unit: useId(), hint: useId() };
  const count = Number(quantity.replace(",", ".")) || 1;
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-32">
          <label htmlFor={ids.quantity} className="caps text-ink-2">
            {t("editor.quantity")}
          </label>
          <input
            id={ids.quantity}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            required
            value={quantity}
            onChange={(e) => onQuantity(e.target.value)}
            onFocus={(e) => e.target.select()}
            aria-invalid={invalid}
            aria-describedby={[servingHint ? ids.hint : "", invalid ? (errorId ?? "") : ""].join(" ").trim() || undefined}
            className="input mt-1.5 text-lg font-medium"
          />
        </div>
        <fieldset className="min-w-0">
          <legend className="sr-only">{t("editor.unit")}</legend>
          <div className="flex flex-wrap gap-2">
            {units.map((u) => (
              <label key={u} className="chip">
                <input type="radio" name={ids.unit} value={u} checked={unit === u} onChange={() => onUnit(u)} className="sr-only" />
                {u === "serving" ? t("units.serving", { count }) : t(`units.${u}`)}
              </label>
            ))}
          </div>
        </fieldset>
      </div>
      {servingHint && (
        <p id={ids.hint} className="text-sm text-ink-2">
          {servingHint}
        </p>
      )}
    </div>
  );
}

/** Calories and macros of a portion, large: what the entry adds to the day. */
export function TotalsPreview({ totals, label }: { totals: MacroTotals; label: string }) {
  const t = useTranslations("Diary");
  const f = useDiaryFormat();
  return (
    <div className="rounded-[20px] bg-field p-4" aria-live="polite">
      <p className="caps text-ink-2">{label}</p>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <p className="font-display text-4xl leading-none font-semibold tracking-[-0.03em] tabular-nums">
          {totals.kcal === null ? t("overview.unknown") : f.kcal(totals.kcal)}
          <span className="ml-1.5 font-sans text-base font-normal text-ink-2">{t("units.kcal")}</span>
        </p>
        <dl className="flex gap-5 text-sm tabular-nums">
          {(["protein", "carbs", "fat"] as const).map((key) => (
            <div key={key}>
              <dt className="text-ink-2">{t(`overview.${key}`)}</dt>
              <dd className="font-medium">{f.macro(totals[key])}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}

/** An error under a form, announced as it appears. */
export function FormError({ id, message }: { id: string; message: string | null }) {
  return (
    <div role="alert" className="empty:hidden">
      {message && (
        <p id={id} className="rounded-2xl bg-alert-soft px-4 py-3 text-sm text-alert">
          {message}
        </p>
      )}
    </div>
  );
}
