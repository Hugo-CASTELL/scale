"use client";

import { useTranslations, type DateTimeFormatOptions } from "next-intl";
import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { dayTicks, yScale } from "@/lib/weights/axis";
import type { BodyFatPoint } from "@/lib/weights/bodyFat";
import type { WeightFormat } from "./useWeightFormat";

const HEIGHT = 200;
const M = { top: 16, right: 12, bottom: 30, left: 44 };

/**
 * Body-fat readings over the same period as the weight chart. Smart-scale readings are filled
 * dots with their smoothed trend; visual estimates are hollow dots, outside the trend. Same
 * interactions as the weight chart: hover or touch, or focus it and use the arrow keys.
 */
export function BodyFatChart({
  points,
  fromDay,
  toDay,
  format: f,
  rangeLabel,
}: {
  /** Readings in the period, oldest first. */
  points: BodyFatPoint[];
  fromDay: number;
  toDay: number;
  format: WeightFormat;
  rangeLabel: string;
}) {
  const t = useTranslations("Dashboard.weight.bodyFatChart");
  const tc = useTranslations("Dashboard.weight.chart");
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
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

  const index = active !== null && active < points.length ? active : null;
  const last = points.length - 1;
  const sliderIndex = index ?? last;

  const innerW = width - M.left - M.right;
  const innerH = HEIGHT - M.top - M.bottom;
  const x0 = fromDay - 0.5;
  const x1 = toDay + 0.5;
  const x = (day: number) => M.left + ((day - x0) / (x1 - x0)) * innerW;
  const values = points.flatMap((p) => (p.trendPct === null ? [p.pct] : [p.pct, p.trendPct]));
  const { lo, hi, ticks } = yScale(values);
  const y = (v: number) => M.top + (1 - (v - lo) / (hi - lo)) * innerH;

  const xTicks = dayTicks(fromDay, toDay, innerW);
  const xTickStyle: DateTimeFormatOptions =
    toDay - fromDay > 75 ? { month: "short", ...(toDay - fromDay > 300 ? { year: "2-digit" } : {}) } : { day: "numeric", month: "short" };

  // The trend only moves on scale readings: draw it through those.
  const scalePoints = points.filter((p) => p.method === "scale" && p.trendPct !== null);
  const trendPath = scalePoints.map((p, i) => `${i ? "L" : "M"}${x(p.day).toFixed(1)},${y(p.trendPct!).toFixed(1)}`).join("");
  const dotR = innerW / Math.max(points.length, 1) >= 10 ? 4 : 2.5;
  const hasVisual = points.some((p) => p.method === "visual");
  const hasScale = scalePoints.length > 0;

  const describe = (p: BodyFatPoint) => {
    const values = { date: f.day(p.day), bodyFat: f.bodyFat(p.pct, p.method), method: t(p.method) };
    return p.method === "scale" && p.trendPct !== null ? t("pointTrend", { ...values, trend: f.bodyFat(p.trendPct, "scale") }) : t("point", values);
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
  const ax = activePoint ? x(activePoint.day) : 0;

  return (
    <section aria-labelledby={titleId} className="mt-6 border-t border-line pt-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <h3 id={titleId} className="caps text-ink-2">
          {t("title")}
        </h3>
        <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-2">
          {hasScale && (
            <li className="flex items-center gap-2">
              <span aria-hidden="true" className="size-2 rounded-full bg-ink-2" />
              {t("scale")}
            </li>
          )}
          {hasVisual && (
            <li className="flex items-center gap-2">
              <span aria-hidden="true" className="size-2.5 rounded-full border-[1.5px] border-ink-2" />
              {t("visual")}
            </li>
          )}
          {hasScale && (
            <li className="flex items-center gap-2">
              <span aria-hidden="true" className="h-0.5 w-4 rounded-full bg-ink" />
              {t("trend")}
            </li>
          )}
        </ul>
      </div>

      <div ref={ref} className="relative select-none">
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
          {ticks.map((v) => (
            <g key={v}>
              <line x1={M.left} x2={width - M.right} y1={y(v)} y2={y(v)} stroke="var(--line)" strokeWidth={1} />
              <text x={M.left - 8} y={y(v)} dy="0.32em" textAnchor="end" fill="var(--ink-2)" className="tabular-nums">
                {f.n.dec(v)}
              </text>
            </g>
          ))}
          <text x={M.left - 8} y={M.top - 6} textAnchor="end" fill="var(--ink-2)">
            %
          </text>

          {xTicks.map((day) => (
            <text key={day} x={x(day)} y={HEIGHT - 8} textAnchor="middle" fill="var(--ink-2)">
              {f.day(day, xTickStyle)}
            </text>
          ))}

          {points.map((p) =>
            p.method === "scale" ? (
              <circle key={p.day} cx={x(p.day)} cy={y(p.pct)} r={dotR} fill="var(--ink-2)" opacity={0.55} />
            ) : (
              <circle key={p.day} cx={x(p.day)} cy={y(p.pct)} r={dotR + 0.5} fill="var(--paper)" stroke="var(--ink-2)" strokeWidth={1.5} />
            ),
          )}
          {scalePoints.length > 1 && (
            <path d={trendPath} fill="none" stroke="var(--ink)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          )}

          {activePoint && (
            <g>
              <line x1={ax} x2={ax} y1={M.top} y2={M.top + innerH} stroke="var(--ink)" strokeWidth={1} strokeDasharray="3 3" />
              {activePoint.method === "scale" && activePoint.trendPct !== null && (
                <circle cx={ax} cy={y(activePoint.trendPct)} r={4} fill="var(--ink)" stroke="var(--paper)" strokeWidth={2} />
              )}
              <circle
                cx={ax}
                cy={y(activePoint.pct)}
                r={5}
                fill={activePoint.method === "scale" ? "var(--ink-2)" : "var(--paper)"}
                stroke={activePoint.method === "scale" ? "var(--paper)" : "var(--ink-2)"}
                strokeWidth={2}
              />
            </g>
          )}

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
          <p className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 text-center text-sm text-ink-2">{tc("emptyRange")}</p>
        )}

        {activePoint && (
          <div
            aria-hidden="true"
            style={{ left: ax, top: M.top, transform: ax > width / 2 ? "translateX(calc(-100% - 12px))" : "translateX(12px)" }}
            className="pointer-events-none absolute z-10 w-max max-w-64 rounded-[14px] border border-line bg-paper px-3.5 py-3 text-sm shadow-[0_12px_32px_-8px_rgb(0_0_0/0.22)]"
          >
            <p className="caps text-ink-2">{f.day(activePoint.day, { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</p>
            <p className="mt-1.5 font-display text-xl font-semibold tracking-[-0.02em] tabular-nums">{f.bodyFat(activePoint.pct, activePoint.method)}</p>
            <p className="mt-1 text-ink-2">{t(activePoint.method)}</p>
            {activePoint.method === "scale" && activePoint.trendPct !== null && (
              <p className="mt-1 flex items-center gap-2 text-ink-2">
                <span className="h-0.5 w-3 rounded-full bg-ink" />
                <span>
                  <span className="font-medium text-ink tabular-nums">{f.bodyFat(activePoint.trendPct, "scale")}</span> {t("trendShort")}
                </span>
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
