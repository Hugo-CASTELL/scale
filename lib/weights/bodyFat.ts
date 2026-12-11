import type { Sex } from "../tdee/bmr";
import { LIMITS } from "../tdee/constants";
import { dayNumber, smooth } from "./trend";

/**
 * Body fat logged with a weigh-in, measured one of two ways: estimated from the mirror (a
 * visual band, stored as its midpoint, or a custom estimate for those the bands don't fit) or
 * read from a smart scale.
 */
export type BodyFatMethod = "visual" | "scale";

export const BODY_FAT_METHODS: readonly BodyFatMethod[] = ["visual", "scale"];

export const BODY_FAT_RANGE = LIMITS.bodyFat;

export type BandId = "1" | "2" | "3" | "4" | "5" | "6" | "7";

export interface VisualBand {
  /** Key of the band's description in the messages, per sex. */
  id: BandId;
  min: number;
  /** null for the open-ended top band. */
  max: number | null;
  /** Value stored for the band. */
  mid: number;
}

/** Bands to estimate body fat by eye, leanest first. Women carry more essential fat. */
export const VISUAL_BANDS: Record<Sex, VisualBand[]> = {
  male: [
    { id: "1", min: 6, max: 9, mid: 8 },
    { id: "2", min: 10, max: 13, mid: 12 },
    { id: "3", min: 14, max: 17, mid: 16 },
    { id: "4", min: 18, max: 22, mid: 20 },
    { id: "5", min: 23, max: 27, mid: 25 },
    { id: "6", min: 28, max: 34, mid: 31 },
    { id: "7", min: 35, max: null, mid: 38 },
  ],
  female: [
    { id: "1", min: 14, max: 17, mid: 16 },
    { id: "2", min: 18, max: 21, mid: 20 },
    { id: "3", min: 22, max: 25, mid: 24 },
    { id: "4", min: 26, max: 30, mid: 28 },
    { id: "5", min: 31, max: 35, mid: 33 },
    { id: "6", min: 36, max: 41, mid: 39 },
    { id: "7", min: 42, max: null, mid: 45 },
  ],
};

/**
 * The band a stored visual value was picked from: the preferred sex's band with that midpoint,
 * else the other sex's. Null for a custom value (one that isn't any band's midpoint).
 */
export function visualBandOf(preferred: Sex, pct: number): { sex: Sex; band: VisualBand } | null {
  const other: Sex = preferred === "male" ? "female" : "male";
  for (const sex of [preferred, other]) {
    const band = VISUAL_BANDS[sex].find((b) => b.mid === pct);
    if (band) return { sex, band };
  }
  return null;
}

export interface BodyFatPoint {
  day: number;
  pct: number;
  method: BodyFatMethod;
  /** Smoothed scale readings up to this day; null before the first scale reading. */
  trendPct: number | null;
}

/**
 * Body-fat readings (sorted by date), with a trend smoothed like the weight's. Only scale
 * readings move the trend: a visual estimate is a band, too coarse to follow day to day.
 */
export function computeBodyFatTrend(
  entries: { date: string; bodyFatPct: number | null; bodyFatMethod: BodyFatMethod | null }[],
): BodyFatPoint[] {
  const points: BodyFatPoint[] = [];
  let last: { day: number; trend: number } | null = null;
  for (const e of entries) {
    const day = dayNumber(e.date);
    if (day === null || e.bodyFatPct === null || e.bodyFatMethod === null) continue;
    if (e.bodyFatMethod === "scale") {
      const trend: number = last ? smooth(last.trend, last.day, e.bodyFatPct, day) : e.bodyFatPct;
      last = { day, trend };
    }
    points.push({ day, pct: e.bodyFatPct, method: e.bodyFatMethod, trendPct: last?.trend ?? null });
  }
  return points;
}
