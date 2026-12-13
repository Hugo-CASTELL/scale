import { dayNumber, dayToDate } from "../weights/trend";

/**
 * Days and times of the diary. Entries are placed on the user's own calendar day and clock, as
 * entered, so a meal logged at 08:15 stays at 08:15 wherever the user later travels. The server
 * learns the user's time zone from a cookie the diary sets, to know which day "today" is.
 */

export const TZ_COOKIE = "tz";

/** Oldest day the diary goes back to. */
export const MIN_DAY = "2000-01-01";

/** Whether `tz` is an IANA time zone this runtime knows. */
export function isTimeZone(tz: unknown): tz is string {
  if (typeof tz !== "string" || tz.length > 64 || !/^[A-Za-z0-9_+\-/]+$/.test(tz)) return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** Calendar day and minute of `now` in a time zone. */
export function localNow(now: Date, timeZone: string): { day: string; minute: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  return { day: `${get("year")}-${get("month")}-${get("day")}`, minute: Number(get("hour")) * 60 + Number(get("minute")) };
}

/** A YYYY-MM-DD day shifted by `delta` days. */
export function addDays(day: string, delta: number): string {
  const n = dayNumber(day);
  return n === null ? day : dayToDate(n + delta);
}

/** Whether `day` is a real date the diary can show: from MIN_DAY to `today` (nothing is logged ahead). */
export function isDiaryDay(day: unknown, today: string): day is string {
  if (typeof day !== "string") return false;
  const n = dayNumber(day);
  const t = dayNumber(today);
  return n !== null && t !== null && n >= dayNumber(MIN_DAY)! && n <= t;
}

/** "HH:MM" of a minute of the day. */
export function minuteToTime(minute: number): string {
  const m = Math.min(1439, Math.max(0, Math.floor(minute)));
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

/** Minute of the day of "HH:MM" (or "HH:MM:SS"), or null. */
export function timeToMinute(time: unknown): number | null {
  if (typeof time !== "string") return null;
  const m = /^([01]\d|2[0-3]):([0-5]\d)(:[0-5]\d)?$/.exec(time.trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}
