"use client";

import { useTranslations } from "next-intl";
import { useId, useMemo, useState } from "react";
import { useTimeZone } from "@/components/layout/useLocalDate";
import { leanMass, type Sex } from "@/lib/tdee/bmr";
import type { UnitSystem } from "@/lib/tdee/units";
import { computeBodyFatTrend } from "@/lib/weights/bodyFat";
import {
  computeTrend,
  dayNumber,
  goalPeriods,
  localDate,
  RATE_MIN_ENTRIES,
  targetWeeklyKg,
  weeklyRate,
  type GoalDirection,
  type GoalPeriodInput,
  type WeightDTO,
} from "@/lib/weights/trend";
import { BodyFatChart } from "./BodyFatChart";
import { DIRECTION_BG, DIRECTION_ORDER } from "./directions";
import { useWeightFormat } from "./useWeightFormat";
import { WeightChart } from "./WeightChart";
import { WeightForm, type EditRequest } from "./WeightForm";
import { WeightTable } from "./WeightTable";

export const RANGES = ["30", "90", "365", "all"] as const;
export type Range = (typeof RANGES)[number];

/** Window of the "recent pace" figure. */
const RATE_WINDOW_DAYS = 28;

/**
 * Weight logging, headline figures, and the chart with its table view. One period selector
 * scopes the chart and the table; the figures above it don't depend on it.
 */
export function WeightBoard({
  weights,
  goals,
  currentRatePct,
  unit,
  defaultSex,
  now,
  focusId,
}: {
  weights: WeightDTO[];
  goals: GoalPeriodInput[];
  /** Weekly rate of the current goal (% of body weight), null without one. */
  currentRatePct: number | null;
  /** The user's unit setting. */
  unit: UnitSystem;
  /** Whose visual body-fat bands the form shows first. */
  defaultSex: Sex;
  now: string;
  focusId: string;
}) {
  const t = useTranslations("Dashboard.weight");
  const timeZone = useTimeZone();
  const [range, setRange] = useState<Range>("90");
  const [edit, setEdit] = useState<EditRequest | null>(null);
  const f = useWeightFormat(unit);

  const today = localDate(now, timeZone);
  const points = useMemo(() => computeTrend(weights), [weights]);
  const periods = useMemo(() => goalPeriods(goals, timeZone), [goals, timeZone]);
  const fatPoints = useMemo(() => computeBodyFatTrend(weights), [weights]);
  const fatByDay = useMemo(() => new Map(fatPoints.map((p) => [p.day, p])), [fatPoints]);

  const latest = points.at(-1) ?? null;
  const lastDay = Math.max(dayNumber(today)!, latest?.day ?? -Infinity);
  const fromDay = range === "all" ? Math.min(points[0]?.day ?? lastDay, lastDay - 29) : lastDay - Number(range) + 1;
  const visible = points.filter((p) => p.day >= fromDay && p.day <= lastDay);
  const visibleFat = fatPoints.filter((p) => p.day >= fromDay && p.day <= lastDay);
  const latestFat = fatPoints.at(-1) ?? null;
  // Lean mass of the day the body fat was measured.
  const latestFatKg = latestFat ? points.find((p) => p.day === latestFat.day)?.weightKg : undefined;

  const rate = weeklyRate(points, lastDay - RATE_WINDOW_DAYS + 1, lastDay);
  const pace = currentRatePct !== null && latest ? targetWeeklyKg(currentRatePct, latest.trendKg) : null;

  return (
    <div className="grid gap-6">
      <WeightForm
        weights={weights}
        today={today}
        unit={unit}
        defaultSex={defaultSex}
        edit={edit}
        onEdited={() => setEdit(null)}
      />
      {latest ? (
        <dl className={`grid gap-x-6 gap-y-5 ${latestFat ? "sm:grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-3"}`}>
          <Stat label={t("stats.latest")} value={f.weight(latest.weightKg)} note={f.day(latest.day)} />
          <Stat label={t("stats.trend")} value={f.weight(latest.trendKg)} note={t("stats.trendNote")} />
          <Stat
            label={t("stats.rate")}
            value={rate === null ? "—" : t("stats.perWeek", { change: f.change(rate) })}
            note={
              rate === null
                ? t("stats.notEnough", { count: RATE_MIN_ENTRIES })
                : pace !== null
                  ? t("stats.pace", { change: f.change(pace) })
                  : t("stats.noGoal")
            }
          />
          {latestFat && (
            <Stat
              label={t("stats.bodyFat")}
              value={f.bodyFat(latestFat.pct, latestFat.method)}
              note={[
                latestFatKg !== undefined ? t("stats.leanMass", { weight: f.weight(leanMass(latestFatKg, latestFat.pct)) }) : "",
                t(`stats.${latestFat.method}`),
                f.day(latestFat.day),
              ]
                .filter(Boolean)
                .join(" · ")}
            />
          )}
        </dl>
      ) : (
        <div className="rounded-[24px] border border-dashed border-line p-5 sm:p-7">
          <h3 className="font-display text-2xl font-semibold tracking-[-0.03em]">{t("empty.title")}</h3>
          <p className="mt-2 max-w-xl text-ink-2">{t("empty.body")}</p>
        </div>
      )}

      {latest && (
        <div className="grid gap-3">
          {/* Settings of the view, kept apart from what they act on. */}
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <RangePicker value={range} onChange={setRange} />
            <Legend directions={[...new Set(periods.map((p) => p.direction))]} />
          </div>
          <div className="rounded-[24px] border border-line p-4 sm:p-6">
            <WeightChart points={visible} periods={periods} fromDay={fromDay} toDay={lastDay} format={f} rangeLabel={t(`ranges.${range}`)} />
            {fatPoints.length > 0 && (
              <BodyFatChart points={visibleFat} fromDay={fromDay} toDay={lastDay} format={f} rangeLabel={t(`ranges.${range}`)} />
            )}
            <WeightTable
              points={visible}
              bodyFat={fatByDay}
              showBodyFat={fatPoints.length > 0}
              periods={periods}
              format={f}
              focusId={focusId}
              onEdit={(p) => {
                const fat = fatByDay.get(dayNumber(p.date)!);
                setEdit({ ...p, bodyFatPct: fat?.pct ?? null, bodyFatMethod: fat?.method ?? null, at: Date.now() });
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="min-w-0 border-t border-line pt-3">
      <dt className="caps text-ink-2">{label}</dt>
      <dd className="mt-2 font-display text-3xl font-semibold tracking-[-0.03em] tabular-nums">{value}</dd>
      <dd className="mt-1 text-sm text-ink-2">{note}</dd>
    </div>
  );
}

function RangePicker({ value, onChange }: { value: Range; onChange: (r: Range) => void }) {
  const t = useTranslations("Dashboard.weight");
  const name = useId();
  return (
    <fieldset className="min-w-0">
      {/* The legend floats so it sits on the chips' line (a legend can't be a flex item). */}
      <legend className="caps float-left mr-3 leading-9 text-ink-2">{t("rangeLegend")}</legend>
      <div className="flex flex-wrap items-center gap-2">
        {RANGES.map((r) => (
          <label key={r} className="chip min-h-9 px-3.5 py-1.5 text-sm">
            <input type="radio" name={name} value={r} checked={value === r} onChange={() => onChange(r)} className="sr-only" />
            {t(`ranges.${r}`)}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Keys of the chart: the two lines, then the goal bands present in the history. */
function Legend({ directions }: { directions: GoalDirection[] }) {
  const t = useTranslations("Dashboard.weight");
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-2">
      <li className="flex items-center gap-2">
        <span aria-hidden="true" className="size-2 rounded-full bg-ink-2" />
        {t("chart.weight")}
      </li>
      <li className="flex items-center gap-2">
        <span aria-hidden="true" className="h-0.5 w-4 rounded-full bg-ink" />
        {t("chart.trend")}
      </li>
      {DIRECTION_ORDER.filter((d) => directions.includes(d))
        .map((d) => (
          <li key={d} className="flex items-center gap-2">
            <span aria-hidden="true" className={`h-2.5 w-3.5 rounded-[3px] ${DIRECTION_BG[d]} opacity-60`} />
            {t(`directions.${d}`)}
          </li>
        ))}
    </ul>
  );
}
