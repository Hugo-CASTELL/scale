"use client";

import { useTranslations } from "next-intl";
import { useActionState, useEffect, useId, useRef, useState } from "react";
import type { Sex } from "@/lib/tdee/bmr";
import { weightRange } from "@/lib/tdee/compute";
import type { UnitSystem } from "@/lib/tdee/units";
import { logWeightAction, type LogWeightState } from "@/lib/weights/actions";
import { BODY_FAT_RANGE, visualBandOf, type BodyFatMethod } from "@/lib/weights/bodyFat";
import { MIN_DATE } from "@/lib/weights/input";
import { dayNumber, type WeightDTO } from "@/lib/weights/trend";
import { BodyFatFields, type BodyFatValue } from "./BodyFatFields";
import { useWeightFormat, type WeightFormat } from "./useWeightFormat";

/** Ask the form to load a weigh-in for editing; `at` makes each request distinct. */
export interface EditRequest {
  date: string;
  weightKg: number;
  bodyFatPct: number | null;
  bodyFatMethod: BodyFatMethod | null;
  /** When it was taken (ISO), if known: loaded into the time field. */
  measuredAt?: string | null;
  at: number;
}

/** HH:MM of an instant, on the reader's clock. */
function clockTime(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/**
 * Logs the weight (and optionally the body fat) of a day: today by default, any earlier day on request. A day has one
 * weigh-in, so saving a day that has one replaces it (the form says so beforehand).
 */
export function WeightForm({
  weights,
  today,
  unit,
  defaultSex,
  edit,
  onEdited,
  stacked = false,
  defaultTime,
}: {
  weights: WeightDTO[];
  /** The reader's calendar day, YYYY-MM-DD. */
  today: string;
  /** The user's unit setting (changed from the account menu). */
  unit: UnitSystem;
  /** Whose visual bands to show first. */
  defaultSex: Sex;
  edit: EditRequest | null;
  onEdited: () => void;
  /** One column whatever the screen (in a sheet), instead of two side by side on wide screens. */
  stacked?: boolean;
  /** Shows a time field, starting at this time (HH:MM); without it, no time is logged. */
  defaultTime?: string;
}) {
  const t = useTranslations("Dashboard.weight.form");
  const te = useTranslations("Dashboard.weight.errors");
  const f = useWeightFormat(unit);
  const ids = { heading: useId(), date: useId(), time: useId(), weight: useId(), hint: useId(), error: useId() };
  /** Wide-screen layout classes, dropped when stacked. */
  const wide = (classes: string) => (stacked ? "" : classes);
  const weightRef = useRef<HTMLInputElement>(null);

  /** null follows "today" (which changes from UTC to the local day after hydration). */
  const [date, setDate] = useState<string | null>(null);
  const [weight, setWeight] = useState("");
  const [time, setTime] = useState(defaultTime ?? "");
  const [bodyFat, setBodyFat] = useState<BodyFatValue>({ method: "none", scale: "", band: null, custom: "", sex: defaultSex });
  // Starts from null so an edit passed on the first render (from /log?date=…) is loaded too.
  const [prevEdit, setPrevEdit] = useState<EditRequest | null>(null);
  if (edit !== prevEdit) {
    setPrevEdit(edit);
    if (edit) {
      setDate(edit.date === today ? null : edit.date);
      setWeight(f.weightValue(edit.weightKg));
      if (defaultTime !== undefined) setTime(edit.measuredAt ? clockTime(edit.measuredAt) : "");
      setBodyFat((b) => {
        const cleared = { ...b, scale: "", band: null, custom: "" };
        const pct = edit.bodyFatPct;
        if (pct === null || edit.bodyFatMethod === null) return { ...cleared, method: "none" };
        if (edit.bodyFatMethod === "scale") return { ...cleared, method: "scale", scale: String(pct) };
        // A visual value is a band's midpoint, or else a custom estimate.
        const found = visualBandOf(b.sex, pct);
        return found
          ? { ...cleared, method: "visual", band: found.band.id, sex: found.sex }
          : { ...cleared, method: "visual", band: "custom", custom: String(pct) };
      });
    }
  }
  useEffect(() => {
    if (edit) weightRef.current?.focus();
  }, [edit]);

  const [result, action, pending] = useActionState<LogWeightState, FormData>(async (prev, formData) => {
    // The time is the reader's own: the browser turns it into an instant, in its zone.
    const measured = defaultTime !== undefined && time ? new Date(`${formData.get("date")}T${time}:00`) : null;
    if (measured && !Number.isNaN(measured.getTime())) formData.set("measuredAt", measured.toISOString());
    const r = await logWeightAction(prev, formData);
    if (r.status === "saved") {
      setWeight("");
      setDate(null);
      // Keep the method: whoever logs body fat usually does it the same way every day.
      setBodyFat((b) => ({ ...b, scale: "", band: null, custom: "" }));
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
  const fieldError = error === "date" || error === "time" || error === "weight" || error === "bodyFat" ? error : null;

  return (
    <form
      action={action}
      aria-labelledby={ids.heading}
      className={`grid gap-x-8 gap-y-4 ${stacked ? "" : "rounded-[24px] bg-field p-5 sm:p-6"} ${wide("lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] lg:grid-rows-[auto_auto_1fr]")}`}
      noValidate
    >
      {/* Left on wide screens: what is logged every day, with the Log button right under it so the
          optional body-fat fields (right) never push it out of reach. */}
      <div className={`flex min-w-0 flex-col gap-4 ${wide("lg:col-start-1 lg:row-start-1")}`}>
        <h3 id={ids.heading} className={stacked ? "caps text-ink-2" : "font-display text-2xl font-semibold tracking-[-0.03em]"}>
          {isToday || selectedDay === null ? t("titleToday") : t("titleOther", { date: f.day(selectedDay) })}
        </h3>

        <div className={`grid gap-3 sm:grid-cols-2 ${wide("lg:grid-cols-1")}`}>
          <div className="min-w-0">
            <label htmlFor={ids.weight} className="caps text-ink-2">
              {t("weight")}
            </label>
            <div className="relative mt-1.5">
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
                className={`input pr-12 ${stacked ? "" : "bg-paper"}`}
              />
              <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-ink-2">
                {f.unitLabel}
              </span>
              <input type="hidden" name="unit" value={unit} />
            </div>
          </div>

          <div className="min-w-0">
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
              className={`input mt-1.5 ${stacked ? "" : "bg-paper"}`}
            />
          </div>

          {defaultTime !== undefined && (
            <div className="min-w-0">
              <label htmlFor={ids.time} className="caps text-ink-2">
                {t("time")}
              </label>
              <input
                id={ids.time}
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                aria-invalid={fieldError === "time"}
                aria-describedby={fieldError === "time" ? ids.error : undefined}
                className="input mt-1.5"
              />
            </div>
          )}
        </div>

        {existing && (
          <p id={ids.hint} className="text-sm text-ink-2">
            {existing.bodyFatPct !== null && existing.bodyFatMethod !== null
              ? t("existingBodyFat", { weight: f.weight(existing.weightKg), bodyFat: f.bodyFat(existing.bodyFatPct, existing.bodyFatMethod) })
              : t("existing", { weight: f.weight(existing.weightKg) })}
          </p>
        )}

        <div role="alert" className="empty:hidden">
          {error && (
            <p id={ids.error} className="rounded-2xl bg-alert-soft px-4 py-3 text-sm text-alert">
              {error === "weight"
                ? te("weight", { min: range.min, max: range.max, unit: f.unitLabel })
                : error === "bodyFat"
                  ? te("bodyFat", BODY_FAT_RANGE)
                  : te(error)}
            </p>
          )}
        </div>
      </div>

      <div className={`min-w-0 ${wide("lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:border-l lg:border-line lg:pl-8")}`}>
        <BodyFatFields value={bodyFat} onChange={setBodyFat} invalid={fieldError === "bodyFat"} errorId={ids.error} />
      </div>

      {/* After the body-fat fields in reading order; on wide screens it sits under the weight. On a phone it
          sticks to the bottom of the screen, so it stays in reach while picking a body-fat band. */}
      <div
        className={`sticky bottom-3 z-10 -m-2 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-full p-2 backdrop-blur ${stacked ? "bg-paper/95" : "bg-field/95"} ${wide("lg:static lg:col-start-1 lg:row-start-2 lg:m-0 lg:self-start lg:bg-transparent lg:p-0 lg:backdrop-blur-none")}`}
      >
        <button
          type="submit"
          disabled={pending}
          className="focus-ring inline-flex min-h-10 items-center rounded-full bg-ink px-5 font-medium text-paper transition-opacity disabled:opacity-60"
        >
          {pending ? t("saving") : existing ? t("update") : t("submit")}
        </button>
        <p role="status" className="text-sm text-ink-2">
          {result.status === "saved" && !pending ? <SavedMessage result={result} format={f} /> : ""}
        </p>
      </div>
    </form>
  );
}

function SavedMessage({ result, format: f }: { result: Extract<LogWeightState, { status: "saved" }>; format: WeightFormat }) {
  const t = useTranslations("Dashboard.weight.form");
  const values = { weight: f.weight(result.weightKg), date: f.day(dayNumber(result.date)!) };
  if (result.bodyFatPct === null || result.bodyFatMethod === null) return t(result.replaced ? "updated" : "saved", values);
  const bodyFat = f.bodyFat(result.bodyFatPct, result.bodyFatMethod);
  return t(result.replaced ? "updatedBodyFat" : "savedBodyFat", { ...values, bodyFat });
}
