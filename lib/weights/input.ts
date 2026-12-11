import { weightRange } from "../tdee/compute";
import { lbToKg, type UnitSystem } from "../tdee/units";
import { dayNumber } from "./trend";

export type WeightInputError = "date" | "weight";

export type ParsedWeight = { ok: true; date: string; weightKg: number; unit: UnitSystem } | { ok: false; error: WeightInputError };

/** Oldest day a weigh-in can be logged for. */
export const MIN_DATE = "2000-01-01";

/**
 * Validates a weigh-in from the form. The date is the user's calendar day; the server only knows
 * UTC, so it accepts up to one day past `now` (time zones run up to UTC+14), never further.
 * Accepts a decimal comma ("72,4").
 */
export function parseWeightInput(input: { date: unknown; weight: unknown; unit: unknown }, now: Date): ParsedWeight {
  const unit: UnitSystem = input.unit === "imperial" ? "imperial" : "metric";

  const day = typeof input.date === "string" ? dayNumber(input.date) : null;
  const latest = Math.floor(now.getTime() / 86_400_000) + 1;
  if (day === null || day < dayNumber(MIN_DATE)! || day > latest) return { ok: false, error: "date" };

  const raw = typeof input.weight === "string" ? input.weight.trim().replace(",", ".") : "";
  const value = /^\d{1,4}(\.\d{1,2})?$/.test(raw) ? Number(raw) : NaN;
  const range = weightRange(unit);
  if (!(value >= range.min && value <= range.max)) return { ok: false, error: "weight" };

  const kg = unit === "imperial" ? lbToKg(value) : value;
  // 0.01 kg keeps a weight entered in lb exact when shown back in lb (as for goals).
  return { ok: true, date: input.date as string, weightKg: Math.round(kg * 100) / 100, unit };
}
