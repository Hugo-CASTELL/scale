"use client";

import { useTranslations, type DateTimeFormatOptions } from "next-intl";
import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { useGoalFormat } from "@/components/dashboard/goals/useGoalFormat";
import { dayTicks, yScale } from "@/lib/weights/axis";
import { goalOnDay, type GoalPeriod, type TrendPoint } from "@/lib/weights/trend";
import { DIRECTION_BG, DIRECTION_VAR } from "./directions";
import type { WeightFormat } from "./useWeightFormat";

const HEIGHT = 300;
const M = { top: 28, right: 12, bottom: 30, left: 44 };
/** Height of the colored strip that keys each goal band at the top of the plot. */
const STRIP = 4;

/**
 * Weigh-ins (dots) and their trend (line) over a period, on top of bands showing which goal was
 * in force each day. Hover or touch anywhere: the crosshair snaps to the nearest weigh-in and a
 * tooltip gives its weight, trend and goal. With the keyboard, focus the chart and use the arrow
 * keys; the same details are announced. Every value is also in the table below the chart.
 */
export function WeightChart({
  points,
  periods,
  fromDay,
  toDay,
  format: f,
  rangeLabel,
}: {
  /** Weigh-ins in the period, oldest first. */
  points: TrendPoint[];
  periods: GoalPeriod[];
  fromDay: number;
  toDay: number;
  format: WeightFormat;
  rangeLabel: string;
}) {
  const t = useTranslations("Dashboard.weight.chart");
  const td = useTranslations("Dashboard.weight.directions");
  const g = useGoalFormat();
  const ref = useRef<HTMLDivElement>(null);
  const hintId = useId();
  const [width, setWidth] = useState(720);
  const [active, setActive] = useState<number | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.max(280, Math.round(entry.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // A new period or new data can leave the selection pointing past the end.
  const index = active !== null && active < points.length ? active : null;

  // Scales. Each day owns the slot [day − ½, day + ½]: bands cover whole days.
  const innerW = width - M.left - M.right;
  const innerH = HEIGHT - M.top - M.bottom;
  const x0 = fromDay - 0.5;
  const x1 = toDay + 0.5;
  const x = (day: number) => M.left + ((day - x0) / (x1 - x0)) * innerW;
  const values = points.flatMap((p) => [f.toUnit(p.weightKg), f.toUnit(p.trendKg)]);
  const { lo, hi, ticks } = yScale(values);
  const y = (v: number) => M.top + (1 - (v - lo) / (hi - lo)) * innerH;

  const xTicks = dayTicks(fromDay, toDay, innerW);
  const xTickStyle: DateTimeFormatOptions =
    toDay - fromDay > 75 ? { month: "short", ...(toDay - fromDay > 300 ? { year: "2-digit" } : {}) } : { day: "numeric", month: "short" };

  const bands = periods
    .map((p) => ({ p, start: Math.max(p.startDay, fromDay), end: Math.min(p.endDay ?? Infinity, toDay + 1) }))
    .filter((b) => b.end > b.start)
    .map((b) => ({ ...b, left: x(b.start - 0.5), right: x(b.end - 0.5) }));

  const trendPath = points.map((p, i) => `${i ? "L" : "M"}${x(p.day).toFixed(1)},${y(f.toUnit(p.trendKg)).toFixed(1)}`).join("");
  const dotR = innerW / Math.max(points.length, 1) >= 10 ? 4 : 2.5;

  const describe = (p: TrendPoint) => {
    const goal = goalOnDay(periods, p.day);
    return t("point", {
      date: f.day(p.day),
      weight: f.weight(p.weightKg),
      trend: f.weight(p.trendKg),
      goal: goal ? t("goal", { goal: g.goal(goal), kcal: g.n.kcal(goal.kcal) }) : t("noGoal"),
    });
  };

  const nearest = (event: PointerEvent<SVGRectElement>) => {
    if (!points.length) return;
    const rect = event.currentTarget.ownerSVGElement!.getBoundingClientRect();
    const day = x0 + ((event.clientX - rect.left - M.left) / innerW) * (x1 - x0);
    let best = 0;
    for (let i = 1; i < points.length; i++) if (Math.abs(points[i].day - day) < Math.abs(points[best].day - day)) best = i;
    setActive(best);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const current = index ?? last;
    const next =
      event.key === "ArrowLeft" ? Math.max(0, current - 1)
      : event.key === "ArrowRight" ? Math.min(last, current + 1)
      : event.key === "Home" ? 0
      : event.key === "End" ? last
      : null;
    if (next === null) return;
    event.preventDefault();
    setActive(next);
  };

  const activePoint = index !== null ? points[index] : null;
  const activeGoal = activePoint ? goalOnDay(periods, activePoint.day) : null;
  const ax = activePoint ? x(activePoint.day) : 0;

  const last = points.length - 1;
  const sliderIndex = index ?? last;

  return (
    <div ref={ref} className="relative select-none">
      {/*
        Keyboard and screen readers: the chart is a slider over the weigh-ins. It sits over the
        plot (the pointer goes through it to the SVG) so its focus ring frames the chart.
      */}
      {points.length > 0 && (
        <div
          tabIndex={0}
          role="slider"
          aria-label={t("label", { range: rangeLabel, count: points.length })}
          aria-describedby={hintId}
          aria-valuemin={1}
          aria-valuemax={points.length}
          aria-valuenow={sliderIndex + 1}
          aria-valuetext={describe(points[sliderIndex])}
          aria-orientation="horizontal"
          onKeyDown={onKeyDown}
          onFocus={() => index === null && setActive(last)}
          onBlur={() => setActive(null)}
          className="focus-ring pointer-events-none absolute inset-0 rounded-[14px]"
        />
      )}
      <p id={hintId} className="sr-only">
        {t("keyboard")}
      </p>

      <svg aria-hidden="true" width={width} height={HEIGHT} className="block max-w-full overflow-visible text-xs">
        {/* Goal bands: a wash over the plot and a solid strip on top, 2px apart from their neighbours. */}
        {bands.map(({ p, left, right }) => {
          const w = Math.max(0, right - left - 2);
          return (
            <g key={p.id}>
              <rect x={left + 1} y={M.top} width={w} height={innerH} fill={DIRECTION_VAR[p.direction]} opacity={0.1} />
              <rect x={left + 1} y={M.top - STRIP - 2} width={w} height={STRIP} rx={2} fill={DIRECTION_VAR[p.direction]} />
              {w >= 64 && (
                <text x={left + 4} y={M.top - STRIP - 8} fill="var(--ink-2)">
                  {td(p.direction)}
                </text>
              )}
            </g>
          );
        })}

        {ticks.map((v) => (
          <g key={v}>
            <line x1={M.left} x2={width - M.right} y1={y(v)} y2={y(v)} stroke="var(--line)" strokeWidth={1} />
            <text x={M.left - 8} y={y(v)} dy="0.32em" textAnchor="end" fill="var(--ink-2)" className="tabular-nums">
              {f.n.dec(v)}
            </text>
          </g>
        ))}
        <text x={M.left - 8} y={M.top - STRIP - 8} textAnchor="end" fill="var(--ink-2)">
          {f.unitLabel}
        </text>

        {xTicks.map((day) => (
          <text key={day} x={x(day)} y={HEIGHT - 8} textAnchor="middle" fill="var(--ink-2)">
            {f.day(day, xTickStyle)}
          </text>
        ))}

        {points.map((p) => (
          <circle key={p.day} cx={x(p.day)} cy={y(f.toUnit(p.weightKg))} r={dotR} fill="var(--ink-2)" opacity={0.55} />
        ))}
        {points.length > 1 && <path d={trendPath} fill="none" stroke="var(--ink)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />}

        {activePoint && (
          <g>
            <line x1={ax} x2={ax} y1={M.top} y2={M.top + innerH} stroke="var(--ink)" strokeWidth={1} strokeDasharray="3 3" />
            <circle cx={ax} cy={y(f.toUnit(activePoint.trendKg))} r={4} fill="var(--ink)" stroke="var(--paper)" strokeWidth={2} />
            <circle cx={ax} cy={y(f.toUnit(activePoint.weightKg))} r={5} fill="var(--ink-2)" stroke="var(--paper)" strokeWidth={2} />
          </g>
        )}

        {/* Hit area: the whole plot, so the pointer only has to be near a date. */}
        <rect
          x={M.left}
          y={M.top}
          width={innerW}
          height={innerH}
          fill="transparent"
          onPointerMove={nearest}
          onPointerDown={nearest}
          onPointerLeave={(e) => e.pointerType === "mouse" && !e.currentTarget.ownerSVGElement?.parentElement?.contains(document.activeElement) && setActive(null)}
        />
      </svg>

      {points.length === 0 && (
        <p className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 text-center text-sm text-ink-2">{t("emptyRange")}</p>
      )}

      {activePoint && (
        <div
          aria-hidden="true"
          style={{ left: ax, top: M.top + 8, transform: ax > width / 2 ? "translateX(calc(-100% - 12px))" : "translateX(12px)" }}
          className="pointer-events-none absolute z-10 w-max max-w-64 rounded-[14px] border border-line bg-paper px-3.5 py-3 text-sm shadow-[0_12px_32px_-8px_rgb(0_0_0/0.22)]"
        >
          <p className="caps text-ink-2">{f.day(activePoint.day, { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</p>
          <p className="mt-1.5 font-display text-xl font-semibold tracking-[-0.02em] tabular-nums">{f.weight(activePoint.weightKg)}</p>
          <p className="mt-1 flex items-center gap-2 text-ink-2">
            <span className="h-0.5 w-3 rounded-full bg-ink" />
            <span>
              <span className="font-medium text-ink tabular-nums">{f.weight(activePoint.trendKg)}</span> {t("trend")}
            </span>
          </p>
          <p className="mt-2 flex items-start gap-2 border-t border-line pt-2 text-ink-2">
            {activeGoal ? (
              <>
                <span className={`mt-1.5 h-2 w-3 flex-none rounded-[2px] ${DIRECTION_BG[activeGoal.direction]}`} />
                <span>
                  <span className="font-medium text-ink">{g.goal(activeGoal)}</span>
                  <br />
                  <span className="tabular-nums">{g.kcal(activeGoal.kcal)}</span>
                  {t("perDay")}
                </span>
              </>
            ) : (
              t("noGoal")
            )}
          </p>
        </div>
      )}
    </div>
  );
}
