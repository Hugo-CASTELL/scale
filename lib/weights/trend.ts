import type { GoalPreset } from "../tdee/goal";
import type { BodyFatMethod } from "./bodyFat";
import type { UnitSystem } from "../tdee/units";

/**
 * Pure helpers for weight tracking, shared by the server and the dashboard chart. Days are
 * calendar dates ("YYYY-MM-DD") handled as whole day numbers since 1970-01-01, so no time zone
 * ever gets in the way once a date has been picked.
 */

/** A weigh-in as sent to the client. */
export interface WeightDTO {
  /** Calendar day, YYYY-MM-DD. */
  date: string;
  weightKg: number;
  unit: UnitSystem;
  /** Body fat % of the day, null when not logged. */
  bodyFatPct: number | null;
  bodyFatMethod: BodyFatMethod | null;
  /** When it was taken (ISO), null when no time was given. */
  measuredAt?: string | null;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Day number of a YYYY-MM-DD date, or null when it isn't a real calendar date. */
export function dayNumber(date: string): number | null {
  const m = ISO_DATE.exec(date);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const ms = Date.UTC(y, mo - 1, d);
  const back = new Date(ms);
  if (back.getUTCFullYear() !== y || back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d) return null;
  return ms / DAY_MS;
}

/** YYYY-MM-DD of a day number. */
export function dayToDate(day: number): string {
  return new Date(day * DAY_MS).toISOString().slice(0, 10);
}

/** Calendar day of an instant in a time zone (YYYY-MM-DD). */
export function localDate(instant: string | Date, timeZone: string): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(instant));
}

/** Smoothing of the trend line: each day moves it 10% of the way to the scale reading. */
export const TREND_ALPHA = 0.1;

/**
 * Next value of a smoothed trend: `value` read on `day`, after a trend of `prevTrend` on
 * `prevDay`. A gap of n days counts as n steps.
 */
export function smooth(prevTrend: number, prevDay: number, value: number, day: number): number {
  return value + (prevTrend - value) * (1 - TREND_ALPHA) ** (day - prevDay);
}

export interface TrendPoint {
  day: number;
  weightKg: number;
  trendKg: number;
}

/**
 * Exponentially smoothed trend of the weigh-ins (sorted by date). Daily readings swing with
 * water and food; the trend shows where the weight is really heading. A gap of n days counts
 * as n steps, so a reading after a long break moves the trend more.
 */
export function computeTrend(entries: Pick<WeightDTO, "date" | "weightKg">[]): TrendPoint[] {
  const points: TrendPoint[] = [];
  for (const e of entries) {
    const day = dayNumber(e.date);
    if (day === null) continue;
    const prev = points.at(-1);
    const trendKg = prev ? smooth(prev.trendKg, prev.day, e.weightKg, day) : e.weightKg;
    points.push({ day, weightKg: e.weightKg, trendKg });
  }
  return points;
}

/** Fewest readings and days needed before a weekly rate means anything. */
export const RATE_MIN_ENTRIES = 3;
export const RATE_MIN_SPAN_DAYS = 7;

/**
 * Weekly change (kg/week) over the points between two days (inclusive): least-squares slope of
 * the readings. Null when there are too few readings, or too close together, to tell.
 */
export function weeklyRate(points: Pick<TrendPoint, "day" | "weightKg">[], fromDay = -Infinity, toDay = Infinity): number | null {
  const pts = points.filter((p) => p.day >= fromDay && p.day <= toDay);
  if (pts.length < RATE_MIN_ENTRIES || pts.at(-1)!.day - pts[0].day < RATE_MIN_SPAN_DAYS) return null;
  const mx = pts.reduce((s, p) => s + p.day, 0) / pts.length;
  const my = pts.reduce((s, p) => s + p.weightKg, 0) / pts.length;
  let num = 0;
  let den = 0;
  for (const p of pts) {
    num += (p.day - mx) * (p.weightKg - my);
    den += (p.day - mx) ** 2;
  }
  return (num / den) * 7;
}

export type GoalDirection = "cut" | "maintain" | "bulk";

/** Direction of a goal from its signed weekly rate. */
export function goalDirection(ratePct: number): GoalDirection {
  return ratePct < 0 ? "cut" : ratePct > 0 ? "bulk" : "maintain";
}

/** Target weekly change in kg for a goal's rate (% of body weight) at a given weight. */
export function targetWeeklyKg(ratePct: number, weightKg: number): number {
  return (ratePct / 100) * weightKg;
}

/** What the chart needs to know about a goal. */
export interface GoalPeriodInput {
  id: string;
  kcal: number;
  goalPreset: GoalPreset;
  ratePct: number;
  pinnedAt: string;
  replacedAt: string | null;
}

export interface GoalPeriod extends GoalPeriodInput {
  direction: GoalDirection;
  /** First day the goal was in force. */
  startDay: number;
  /** First day it no longer was; null while current. */
  endDay: number | null;
}

/**
 * The days each goal was in force, in the reader's time zone, oldest first. A goal pinned and
 * replaced on the same day never owned a whole day, so it gets no period. Days covered by no
 * goal (before the first one, or after a deleted one) belong to none.
 */
export function goalPeriods(goals: GoalPeriodInput[], timeZone: string): GoalPeriod[] {
  return goals
    .map((g) => ({
      ...g,
      direction: goalDirection(g.ratePct),
      startDay: dayNumber(localDate(g.pinnedAt, timeZone))!,
      endDay: g.replacedAt ? dayNumber(localDate(g.replacedAt, timeZone))! : null,
    }))
    .filter((p) => p.endDay === null || p.endDay > p.startDay)
    .sort((a, b) => a.pinnedAt.localeCompare(b.pinnedAt));
}

/** The goal in force on a day (the latest one pinned on or before it), if any. */
export function goalOnDay(periods: GoalPeriod[], day: number): GoalPeriod | null {
  for (let i = periods.length - 1; i >= 0; i--) {
    const p = periods[i];
    if (p.startDay <= day && (p.endDay === null || day < p.endDay)) return p;
  }
  return null;
}
