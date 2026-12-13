import { weightRange } from "../tdee/compute";
import { lbToKg, type UnitSystem } from "../tdee/units";
import { BODY_FAT_RANGE, type BodyFatMethod } from "./bodyFat";
import { dayNumber } from "./trend";

export type WeightInputError = "date" | "time" | "weight" | "bodyFat";

export type ParsedWeight =
  | {
      ok: true;
      date: string;
      weightKg: number;
      unit: UnitSystem;
      bodyFatPct: number | null;
      bodyFatMethod: BodyFatMethod | null;
      /** When it was taken (ISO), if a time was given. */
      measuredAt: string | null;
    }
  | { ok: false; error: WeightInputError };

/** Oldest day a weigh-in can be logged for. */
export const MIN_DATE = "2000-01-01";

/**
 * Validates a weigh-in from the form. The date is the user's calendar day; the server only knows
 * UTC, so it accepts up to one day past `now` (time zones run up to UTC+14), never further.
 * Accepts a decimal comma ("72,4").
 */
export function parseWeightInput(
  input: { date: unknown; weight: unknown; unit: unknown; bodyFat?: unknown; bodyFatMethod?: unknown; measuredAt?: unknown },
  now: Date,
): ParsedWeight {
  const unit: UnitSystem = input.unit === "imperial" ? "imperial" : "metric";

  const day = typeof input.date === "string" ? dayNumber(input.date) : null;
  const latest = Math.floor(now.getTime() / 86_400_000) + 1;
  if (day === null || day < dayNumber(MIN_DATE)! || day > latest) return { ok: false, error: "date" };

  const raw = typeof input.weight === "string" ? input.weight.trim().replace(",", ".") : "";
  const value = /^\d{1,4}(\.\d{1,2})?$/.test(raw) ? Number(raw) : NaN;
  const range = weightRange(unit);
  if (!(value >= range.min && value <= range.max)) return { ok: false, error: "weight" };

  const bodyFat = parseBodyFat(input.bodyFatMethod, input.bodyFat);
  if (bodyFat === "error") return { ok: false, error: "bodyFat" };

  const measuredAt = parseMeasuredAt(input.measuredAt, day);
  if (measuredAt === "error") return { ok: false, error: "time" };

  const kg = unit === "imperial" ? lbToKg(value) : value;
  // 0.01 kg keeps a weight entered in lb exact when shown back in lb (as for goals).
  return { ok: true, date: input.date as string, weightKg: Math.round(kg * 100) / 100, unit, ...bodyFat, measuredAt };
}

/**
 * Optional time of the weigh-in: an instant the browser built from the day and the time picked
 * in its own zone. It must fall on that calendar day somewhere on Earth (UTC-12 to UTC+14).
 */
function parseMeasuredAt(raw: unknown, day: number): string | null | "error" {
  if (raw === undefined || raw === null || raw === "") return null;
  if (typeof raw !== "string" || raw.length > 40) return "error";
  const ms = Date.parse(raw);
  if (!Number.isFinite(ms)) return "error";
  const start = day * 86_400_000 - 14 * 3_600_000;
  const end = (day + 1) * 86_400_000 + 12 * 3_600_000;
  return ms >= start && ms < end ? new Date(ms).toISOString() : "error";
}

/**
 * Optional body fat: no method (or "none") means none. Either method takes one decimal at most:
 * a visual estimate is usually a band's midpoint, but can be any value (e.g. a very lean athlete
 * below the bands).
 */
function parseBodyFat(method: unknown, raw: unknown): { bodyFatPct: number | null; bodyFatMethod: BodyFatMethod | null } | "error" {
  if (method !== "visual" && method !== "scale") return { bodyFatPct: null, bodyFatMethod: null };
  const s = typeof raw === "string" ? raw.trim().replace(",", ".") : "";
  const value = /^\d{1,2}(\.\d)?$/.test(s) ? Number(s) : NaN;
  if (!(value >= BODY_FAT_RANGE.min && value <= BODY_FAT_RANGE.max)) return "error";
  return { bodyFatPct: value, bodyFatMethod: method };
}
