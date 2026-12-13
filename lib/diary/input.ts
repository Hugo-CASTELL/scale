import { dayNumber } from "../weights/trend";
import type { MacroTotals, PortionUnit } from "../foods/nutrients";
import { MIN_DAY, timeToMinute } from "./day";

/**
 * Validation of the diary's forms. Numbers accept a decimal comma; every check is done again on
 * the server, whatever the client sent.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (value: unknown): value is string => typeof value === "string" && UUID.test(value);

/** Most a quick entry can hold: a whole (very big) day. */
export const QUICK_MAX = { kcal: 20_000, protein: 2_000, carbs: 2_000, fat: 2_000 } as const;
/** Most a portion can be: 10 kg/l, or 100 servings. */
export const PORTION_MAX = { g: 10_000, ml: 10_000, serving: 100 } as const;

export type WhenError = "date" | "time";
export type ParsedWhen = { ok: true; day: string; minute: number } | { ok: false; error: WhenError };

/**
 * The day and time an entry is placed at. The day is the user's calendar day: the server only
 * knows UTC, so it accepts up to a day past `now` (time zones run up to UTC+14), never further.
 */
export function parseWhen(input: { date: unknown; time: unknown }, now: Date): ParsedWhen {
  const day = typeof input.date === "string" ? dayNumber(input.date) : null;
  const latest = Math.floor(now.getTime() / 86_400_000) + 1;
  if (day === null || day < dayNumber(MIN_DAY)! || day > latest) return { ok: false, error: "date" };
  const minute = timeToMinute(input.time);
  if (minute === null) return { ok: false, error: "time" };
  return { ok: true, day: input.date as string, minute };
}

/**
 * An optional non-negative number with up to `decimals` decimals: null when left empty, "error"
 * when malformed or above `max`.
 */
export function parseAmount(raw: unknown, max: number, decimals = 2): number | null | "error" {
  if (raw === null || raw === undefined) return null;
  if (typeof raw !== "string") return "error";
  const s = raw.trim().replace(",", ".");
  if (s === "") return null;
  const pattern = decimals > 0 ? `^\\d{1,6}(\\.\\d{1,${decimals}})?$` : "^\\d{1,6}$";
  if (!new RegExp(pattern).test(s)) return "error";
  const n = Number(s);
  return n <= max ? n : "error";
}

export type QuickError = "empty" | keyof MacroTotals;
export type ParsedQuick = { ok: true; totals: MacroTotals } | { ok: false; error: QuickError };

/** A quick entry: calories and macros, each optional, at least one given. */
export function parseQuickInput(input: Record<keyof MacroTotals, unknown>): ParsedQuick {
  const totals: MacroTotals = { kcal: null, protein: null, carbs: null, fat: null };
  for (const key of ["kcal", "protein", "carbs", "fat"] as const) {
    const v = parseAmount(input[key], QUICK_MAX[key], 1);
    if (v === "error") return { ok: false, error: key };
    totals[key] = v;
  }
  if (Object.values(totals).every((v) => v === null)) return { ok: false, error: "empty" };
  return { ok: true, totals };
}

export type ParsedPortion = { ok: true; quantity: number; unit: PortionUnit } | { ok: false; error: "quantity" };

/** A portion: a positive quantity in g, ml or servings. */
export function parsePortion(input: { quantity: unknown; unit: unknown }): ParsedPortion {
  const unit = input.unit;
  if (unit !== "g" && unit !== "ml" && unit !== "serving") return { ok: false, error: "quantity" };
  const q = parseAmount(input.quantity, PORTION_MAX[unit], 2);
  if (q === null || q === "error" || q <= 0) return { ok: false, error: "quantity" };
  return { ok: true, quantity: q, unit };
}
