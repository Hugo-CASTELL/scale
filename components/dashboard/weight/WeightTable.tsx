"use client";

import { useTranslations } from "next-intl";
import { useId, useState, useTransition } from "react";
import { useGoalFormat } from "@/components/dashboard/goals/useGoalFormat";
import { deleteWeightAction } from "@/lib/weights/actions";
import type { BodyFatPoint } from "@/lib/weights/bodyFat";
import { dayToDate, goalOnDay, type GoalPeriod, type TrendPoint } from "@/lib/weights/trend";
import { DIRECTION_BG } from "./directions";
import type { WeightFormat } from "./useWeightFormat";

/**
 * The chart's data as a table (newest first), collapsed by default. Each row can be loaded in
 * the form to be corrected, or deleted after a second, explicit click.
 */
export function WeightTable({
  points,
  periods,
  bodyFat,
  showBodyFat,
  format: f,
  focusId,
  onEdit,
}: {
  points: TrendPoint[];
  periods: GoalPeriod[];
  /** Body fat by day number. */
  bodyFat: Map<number, BodyFatPoint>;
  /** Whether to have a body-fat column (once any has been logged). */
  showBodyFat: boolean;
  format: WeightFormat;
  /** Where focus goes once a deleted row (and its buttons) is gone. */
  focusId: string;
  onEdit: (entry: { date: string; weightKg: number }) => void;
}) {
  const t = useTranslations("Dashboard.weight.table");
  const g = useGoalFormat();
  const panelId = useId();
  const deleteId = (day: number) => `${panelId}-delete-${day}`;
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const rows = [...points].reverse();

  const remove = (day: number) => {
    setError(null);
    startTransition(async () => {
      const result = await deleteWeightAction(dayToDate(day));
      setConfirming(null);
      if (result.ok) {
        setMessage(t("deleted", { date: f.day(day) }));
        requestAnimationFrame(() => document.getElementById(focusId)?.focus());
      } else {
        setError(t(`errors.${result.error}`));
      }
    });
  };

  return (
    <div className="mt-4 border-t border-line pt-3">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        className="focus-ring inline-flex min-h-10 items-center gap-2 rounded-full px-1 text-sm font-medium text-ink-2 hover:text-ink"
      >
        {open ? t("hide") : t("show", { count: points.length })}
        <span aria-hidden="true" className={`transition-transform motion-reduce:transition-none ${open ? "rotate-45" : ""}`}>
          +
        </span>
      </button>

      <p role="status" className="sr-only">
        {message}
      </p>
      {error && (
        <p role="alert" className="mt-2 rounded-2xl bg-alert-soft px-4 py-3 text-sm text-alert">
          {error}
        </p>
      )}

      {open && (
        <div id={panelId} className="mt-3 max-h-96 overflow-auto rounded-[14px] border border-line">
          <table className="w-full text-sm tabular-nums">
            <caption className="sr-only">{t("caption")}</caption>
            <thead className="sticky top-0 bg-paper">
              <tr className="text-ink-2">
                <th scope="col" className="caps px-3 py-2 text-left font-medium">
                  {t("date")}
                </th>
                <th scope="col" className="caps px-3 py-2 text-right font-medium">
                  {t("weight")}
                </th>
                <th scope="col" className="caps px-3 py-2 text-right font-medium">
                  {t("trend")}
                </th>
                {showBodyFat && (
                  <th scope="col" className="caps px-3 py-2 text-right font-medium">
                    {t("bodyFat")}
                  </th>
                )}
                <th scope="col" className="caps px-3 py-2 text-left font-medium">
                  {t("goal")}
                </th>
                <th scope="col" className="px-3 py-2">
                  <span className="sr-only">{t("actions")}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => {
                const goal = goalOnDay(periods, p.day);
                const fat = bodyFat.get(p.day);
                const date = f.day(p.day);
                return (
                  <tr key={p.day} className="border-t border-line">
                    <th scope="row" className="px-3 py-2 text-left font-normal whitespace-nowrap">
                      <time dateTime={dayToDate(p.day)}>{date}</time>
                    </th>
                    <td className="px-3 py-2 text-right font-medium whitespace-nowrap">{f.weight(p.weightKg)}</td>
                    <td className="px-3 py-2 text-right whitespace-nowrap text-ink-2">{f.weight(p.trendKg)}</td>
                    {showBodyFat && (
                      <td className="px-3 py-2 text-right whitespace-nowrap">
                        {fat ? f.bodyFat(fat.pct, fat.method) : <span className="text-ink-2">—</span>}
                      </td>
                    )}
                    <td className="px-3 py-2 whitespace-nowrap">
                      {goal ? (
                        <span className="inline-flex items-center gap-2">
                          <span aria-hidden="true" className={`h-2 w-3 rounded-[2px] ${DIRECTION_BG[goal.direction]}`} />
                          {g.goal(goal)}
                        </span>
                      ) : (
                        <span className="text-ink-2">—</span>
                      )}
                    </td>
                    <td className="px-2 py-1 text-right whitespace-nowrap">
                      {confirming === p.day ? (
                        <span className="inline-flex gap-1">
                          <button
                            type="button"
                            disabled={pending}
                            onClick={() => remove(p.day)}
                            // The Delete button it replaces had focus.
                            ref={(el) => {
                              if (el && document.activeElement === document.body) el.focus();
                            }}
                            aria-label={t("confirmLabel", { date })}
                            className="focus-ring inline-flex min-h-9 items-center rounded-full bg-alert px-3 font-medium text-paper disabled:opacity-60"
                          >
                            {pending ? t("deleting") : t("confirm")}
                          </button>
                          <button
                            type="button"
                            disabled={pending}
                            onClick={() => {
                              setConfirming(null);
                              requestAnimationFrame(() => document.getElementById(deleteId(p.day))?.focus());
                            }}
                            className="focus-ring inline-flex min-h-9 items-center rounded-full px-3 text-ink-2 hover:text-ink"
                          >
                            {t("cancel")}
                          </button>
                        </span>
                      ) : (
                        <span className="inline-flex gap-1">
                          <button
                            type="button"
                            onClick={() => onEdit({ date: dayToDate(p.day), weightKg: p.weightKg })}
                            aria-label={t("editLabel", { date })}
                            className="focus-ring inline-flex min-h-9 items-center rounded-full px-3 text-ink-2 underline decoration-line underline-offset-4 hover:text-ink hover:decoration-ink"
                          >
                            {t("edit")}
                          </button>
                          <button
                            id={deleteId(p.day)}
                            type="button"
                            onClick={() => setConfirming(p.day)}
                            aria-label={t("deleteLabel", { date })}
                            className="focus-ring inline-flex min-h-9 items-center rounded-full px-3 text-ink-2 underline decoration-line underline-offset-4 hover:text-alert hover:decoration-alert"
                          >
                            {t("delete")}
                          </button>
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
