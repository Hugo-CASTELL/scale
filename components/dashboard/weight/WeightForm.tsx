"use client";

import { useTranslations } from "next-intl";
import { useActionState, useEffect, useId, useRef, useState } from "react";
import { weightRange } from "@/lib/tdee/compute";
import { kgToLb, lbToKg, type UnitSystem } from "@/lib/tdee/units";
import { logWeightAction, type LogWeightState } from "@/lib/weights/actions";
import { MIN_DATE } from "@/lib/weights/input";
import { dayNumber, type WeightDTO } from "@/lib/weights/trend";
import { useWeightFormat } from "./useWeightFormat";

/** Ask the form to load a weigh-in for editing; `at` makes each request distinct. */
export interface EditRequest {
  date: string;
  weightKg: number;
  at: number;
}

/**
 * Logs the weight of a day: today by default, any earlier day on request. A day has one
 * weigh-in, so saving a day that has one replaces it (the form says so beforehand).
 */
export function WeightForm({
  weights,
  today,
  unit,
  onUnitChange,
  edit,
  onEdited,
}: {
  weights: WeightDTO[];
  /** The reader's calendar day, YYYY-MM-DD. */
  today: string;
  unit: UnitSystem;
  onUnitChange: (unit: UnitSystem) => void;
  edit: EditRequest | null;
  onEdited: () => void;
}) {
  const t = useTranslations("Dashboard.weight.form");
  const te = useTranslations("Dashboard.weight.errors");
  const tu = useTranslations("Tdee.units");
  const f = useWeightFormat(unit);
  const ids = { heading: useId(), date: useId(), weight: useId(), hint: useId(), error: useId() };
  const weightRef = useRef<HTMLInputElement>(null);

  /** null follows "today" (which changes from UTC to the local day after hydration). */
  const [date, setDate] = useState<string | null>(null);
  const [weight, setWeight] = useState("");
  const [prevEdit, setPrevEdit] = useState(edit);
  if (edit !== prevEdit) {
    setPrevEdit(edit);
    if (edit) {
      setDate(edit.date === today ? null : edit.date);
      setWeight(f.weightValue(edit.weightKg));
    }
  }
  useEffect(() => {
    if (edit) weightRef.current?.focus();
  }, [edit]);

  const [result, action, pending] = useActionState<LogWeightState, FormData>(async (prev, formData) => {
    const r = await logWeightAction(prev, formData);
    if (r.status === "saved") {
      setWeight("");
      setDate(null);
      onEdited();
    }
    return r;
  }, { status: "idle" });

  const selected = date ?? today;
  const isToday = selected === today;
  const existing = weights.find((w) => w.date === selected);
  const selectedDay = dayNumber(selected);
  const range = weightRange(unit);
  const error = result.status === "error" && !pending ? result.error : null;
  const fieldError = error === "date" || error === "weight" ? error : null;

  /** Switching units converts what was typed, so the weight doesn't silently change. */
  const switchUnit = (next: UnitSystem) => {
    const value = Number(weight.replace(",", "."));
    if (weight.trim() && Number.isFinite(value) && next !== unit) {
      const converted = next === "imperial" ? kgToLb(value) : lbToKg(value);
      setWeight(String(Math.round(converted * 10) / 10));
    }
    onUnitChange(next);
  };

  return (
    <form action={action} aria-labelledby={ids.heading} className="rounded-[24px] bg-field p-6 sm:p-7 lg:self-start" noValidate>
      <h3 id={ids.heading} className="font-display text-2xl font-semibold tracking-[-0.03em]">
        {isToday || selectedDay === null ? t("titleToday") : t("titleOther", { date: f.day(selectedDay) })}
      </h3>

      <div className="mt-5 grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto]">
        <div className="min-w-0">
          <label htmlFor={ids.weight} className="caps text-ink-2">
            {t("weight")}
          </label>
          <div className="relative mt-2">
            <input
              ref={weightRef}
              id={ids.weight}
              name="weight"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              required
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              aria-invalid={fieldError === "weight"}
              aria-describedby={[existing ? ids.hint : "", fieldError === "weight" ? ids.error : ""].join(" ").trim() || undefined}
              placeholder={existing ? f.weightValue(existing.weightKg) : ""}
              className="input bg-paper pr-12 text-lg"
            />
            <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-ink-2">
              {f.unitLabel}
            </span>
          </div>
        </div>
        <fieldset className="flex items-end gap-2">
          <legend className="caps mb-2 text-ink-2">{tu("legend")}</legend>
          <input type="hidden" name="unit" value={unit} />
          {(["metric", "imperial"] as const).map((u) => (
            <label key={u} className="chip min-h-12 bg-paper">
              <input type="radio" name="unit-choice" checked={unit === u} onChange={() => switchUnit(u)} className="sr-only" />
              {u === "metric" ? tu("kg") : tu("lb")}
            </label>
          ))}
        </fieldset>
      </div>

      <div className="mt-4">
        <label htmlFor={ids.date} className="caps text-ink-2">
          {t("date")}
        </label>
        <input
          id={ids.date}
          name="date"
          type="date"
          required
          min={MIN_DATE}
          max={today}
          value={selected}
          onChange={(e) => setDate(e.target.value && e.target.value !== today ? e.target.value : null)}
          aria-invalid={fieldError === "date"}
          aria-describedby={fieldError === "date" ? ids.error : undefined}
          className="input mt-2 bg-paper"
        />
      </div>

      {existing && (
        <p id={ids.hint} className="mt-4 text-sm text-ink-2">
          {t("existing", { weight: f.weight(existing.weightKg) })}
        </p>
      )}

      <div role="alert">
        {error && (
          <p id={ids.error} className="mt-4 rounded-2xl bg-alert-soft px-4 py-3 text-sm text-alert">
            {error === "weight" ? te("weight", { min: range.min, max: range.max, unit: f.unitLabel }) : te(error)}
          </p>
        )}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
        <button
          type="submit"
          disabled={pending}
          className="focus-ring inline-flex min-h-12 items-center rounded-full bg-ink px-6 font-medium text-paper transition-opacity disabled:opacity-60"
        >
          {pending ? t("saving") : existing ? t("update") : t("submit")}
        </button>
        <p role="status" className="text-sm text-ink-2">
          {result.status === "saved" && !pending
            ? t(result.replaced ? "updated" : "saved", { weight: f.weight(result.weightKg), date: f.day(dayNumber(result.date)!) })
            : ""}
        </p>
      </div>
    </form>
  );
}
