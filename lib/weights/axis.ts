/** Axis helpers of the weight chart (values already in the display unit, days as day numbers). */

/** A y range with some air, and round ticks inside it (about five). */
export function yScale(values: number[]): { lo: number; hi: number; ticks: number[] } {
  if (!values.length) return { lo: 0, hi: 1, ticks: [] };
  let lo = Math.min(...values);
  let hi = Math.max(...values);
  const pad = Math.max((hi - lo) * 0.15, 0.5);
  lo -= pad;
  hi += pad;
  const raw = (hi - lo) / 5;
  const step = [0.1, 0.2, 0.25, 0.5, 1, 2, 2.5, 5, 10, 20, 25, 50].find((s) => s >= raw) ?? 100;
  const ticks: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) ticks.push(Math.round(v * 100) / 100);
  return { lo, hi, ticks };
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Days to label on the x axis: weekly for short periods, month starts for long ones. */
export function dayTicks(fromDay: number, toDay: number, width: number): number[] {
  const max = Math.max(2, Math.floor(width / 72));
  const span = toDay - fromDay;
  if (span <= 75) {
    const step = [1, 2, 7, 14].find((s) => span / s <= max) ?? 14;
    const ticks: number[] = [];
    for (let d = toDay; d >= fromDay; d -= step) ticks.unshift(d);
    return ticks;
  }
  const months: number[] = [];
  const start = new Date(fromDay * DAY_MS);
  for (let m = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1)); m.getTime() / DAY_MS <= toDay; m.setUTCMonth(m.getUTCMonth() + 1)) {
    months.push(m.getTime() / DAY_MS);
  }
  const every = [1, 2, 3, 6, 12].find((k) => months.length / k <= max) ?? 12;
  // Keep January (year starts) on the grid when skipping months.
  return months.filter((d) => new Date(d * DAY_MS).getUTCMonth() % every === 0);
}
