import { describe, expect, it } from "vitest";
import { dayTicks, yScale } from "./axis";
import { dayNumber, dayToDate } from "./trend";

describe("yScale", () => {
  it("pads the range and puts round ticks inside it", () => {
    const { lo, hi, ticks } = yScale([70.2, 72.9]);
    expect(lo).toBeLessThan(70.2);
    expect(hi).toBeGreaterThan(72.9);
    expect(ticks.length).toBeGreaterThanOrEqual(3);
    expect(ticks.every((v) => v >= lo && v <= hi)).toBe(true);
    expect(ticks).toEqual([70, 71, 72, 73]);
  });
  it("handles a single value", () => expect(yScale([80]).ticks.length).toBeGreaterThan(0));
});

describe("dayTicks", () => {
  it("labels weeks ending today on short periods", () => {
    const to = dayNumber("2026-12-10")!;
    const ticks = dayTicks(to - 29, to, 600);
    expect(ticks.at(-1)).toBe(to);
    expect(ticks[1] - ticks[0]).toBe(7);
  });
  it("labels month starts on long periods", () => {
    const to = dayNumber("2026-12-10")!;
    const ticks = dayTicks(to - 364, to, 600).map(dayToDate);
    expect(ticks.every((d) => d.endsWith("-01"))).toBe(true);
    expect(ticks.length).toBeLessThanOrEqual(8);
  });
});
