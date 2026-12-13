"use client";

import { useTranslations } from "next-intl";
import type { Totals } from "@/lib/diary/aggregate";
import { useDiaryFormat } from "./format";

/**
 * The day's totals: calories against the current goal (when there is one), and the macros. Unknown
 * values aren't zero: a day with some entries that don't say shows what is known, and says so.
 */
export function DayOverview({ totals, goalKcal }: { totals: Totals; goalKcal: number | null }) {
  const t = useTranslations("Diary.overview");
  const f = useDiaryFormat();
  const kcal = totals.kcal ?? 0;
  const share = goalKcal ? Math.min(1, kcal / goalKcal) : 0;
  const over = goalKcal !== null && kcal > goalKcal;
  const partial = Object.values(totals.partial).some(Boolean);

  return (
    <section aria-label={t("label")} className="rounded-[28px] bg-panel p-5 text-panel-ink sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div className="min-w-0">
          <p className="caps text-panel-ink-2">{t("label")}</p>
          <p className="mt-2 font-display text-[clamp(2.75rem,9vw,4rem)] leading-[0.9] font-semibold tracking-[-0.045em] tabular-nums">
            {f.kcal(kcal)}
            <span className="ml-2 font-sans text-lg font-normal tracking-normal text-panel-ink-2">{t("kcal")}</span>
          </p>
          {goalKcal !== null && (
            <p className="mt-2 text-sm text-panel-ink-2 tabular-nums">
              {t("goal", { goal: f.kcal(goalKcal) })}
              {" · "}
              <span className={over ? "font-medium text-panel-warm" : "text-panel-ink"}>
                {over ? t("over", { kcal: f.kcal(kcal - goalKcal) }) : t("left", { kcal: f.kcal(goalKcal - kcal) })}
              </span>
            </p>
          )}
        </div>
        <dl className="grid grid-cols-3 gap-x-6 gap-y-1 tabular-nums sm:gap-x-8">
          {(["protein", "carbs", "fat"] as const).map((key) => (
            <div key={key} className="min-w-0">
              <dt className="caps text-panel-ink-2">{t(key)}</dt>
              <dd className="mt-1 font-display text-2xl font-semibold tracking-[-0.03em]">
                {totals[key] === null ? t("unknown") : f.grams(totals[key])}
                {totals[key] !== null && <span className="ml-0.5 font-sans text-sm font-normal text-panel-ink-2">g</span>}
              </dd>
            </div>
          ))}
        </dl>
      </div>
      {goalKcal !== null && (
        <div aria-hidden="true" className="mt-5 h-1.5 overflow-hidden rounded-full bg-panel-line">
          <div className={`h-full rounded-full transition-[width] duration-500 ${over ? "bg-warm" : "bg-accent"}`} style={{ width: `${share * 100}%` }} />
        </div>
      )}
      {partial && <p className="mt-3 text-xs text-panel-ink-2">{t("partial")}</p>}
    </section>
  );
}
