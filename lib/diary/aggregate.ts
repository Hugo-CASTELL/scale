import { sumTotals, type MacroTotals } from "../foods/nutrients";

/**
 * The timeline's grouping: by hour, and nothing else. Hours with entries carry their totals;
 * runs of empty hours between them are folded into gaps, so an empty afternoon is one quiet line.
 */

export type Totals = ReturnType<typeof sumTotals>;

export interface HourGroup<E> {
  type: "hour";
  hour: number;
  entries: E[];
  totals: Totals;
}

export interface HourGap {
  type: "gap";
  /** First and last empty hour of the run. */
  from: number;
  to: number;
}

/** Entries by hour in time order, with the empty runs between the first and last group as gaps. */
export function groupByHour<E extends MacroTotals & { minute: number }>(entries: readonly E[]): (HourGroup<E> | HourGap)[] {
  const byHour = new Map<number, E[]>();
  for (const e of [...entries].sort((a, b) => a.minute - b.minute)) {
    const hour = Math.floor(e.minute / 60);
    byHour.set(hour, [...(byHour.get(hour) ?? []), e]);
  }
  const hours = [...byHour.keys()].sort((a, b) => a - b);
  const out: (HourGroup<E> | HourGap)[] = [];
  hours.forEach((hour, i) => {
    const prev = hours[i - 1];
    if (prev !== undefined && hour - prev > 1) out.push({ type: "gap", from: prev + 1, to: hour - 1 });
    const list = byHour.get(hour)!;
    out.push({ type: "hour", hour, entries: list, totals: sumTotals(list) });
  });
  return out;
}
