import { describe, expect, it } from "vitest";
import {
  computeTrend,
  dayNumber,
  dayToDate,
  goalDirection,
  goalOnDay,
  goalPeriods,
  localDate,
  TREND_ALPHA,
  weeklyRate,
  type GoalPeriodInput,
} from "./trend";

describe("dayNumber", () => {
  it("round-trips dates", () => {
    const d = dayNumber("2026-12-10")!;
    expect(dayToDate(d)).toBe("2026-12-10");
    expect(dayNumber("2026-12-11")).toBe(d + 1);
  });
  it("rejects malformed and impossible dates", () => {
    expect(dayNumber("2026-02-30")).toBeNull();
    expect(dayNumber("2026-13-01")).toBeNull();
    expect(dayNumber("10/12/2026")).toBeNull();
    expect(dayNumber("2026-12-10T00:00:00Z")).toBeNull();
  });
});

describe("localDate", () => {
  it("uses the reader's time zone", () => {
    expect(localDate("2026-12-10T23:30:00Z", "UTC")).toBe("2026-12-10");
    expect(localDate("2026-12-10T23:30:00Z", "Europe/Paris")).toBe("2026-12-11");
    expect(localDate("2026-12-10T03:00:00Z", "America/New_York")).toBe("2026-12-09");
  });
});

describe("computeTrend", () => {
  it("starts at the first reading and moves 10% a day", () => {
    const t = computeTrend([
      { date: "2026-12-01", weightKg: 80 },
      { date: "2026-12-02", weightKg: 79 },
    ]);
    expect(t[0].trendKg).toBe(80);
    expect(t[1].trendKg).toBeCloseTo(80 - TREND_ALPHA, 10);
  });
  it("lets a long gap move the trend further", () => {
    const one = computeTrend([
      { date: "2026-12-01", weightKg: 80 },
      { date: "2026-12-02", weightKg: 78 },
    ]);
    const ten = computeTrend([
      { date: "2026-12-01", weightKg: 80 },
      { date: "2026-12-11", weightKg: 78 },
    ]);
    expect(ten[1].trendKg).toBeLessThan(one[1].trendKg);
    expect(ten[1].trendKg).toBeCloseTo(78 + 2 * 0.9 ** 10, 10);
  });
});

describe("weeklyRate", () => {
  const steady = Array.from({ length: 15 }, (_, i) => ({ day: 1000 + i, weightKg: 80 - i * 0.1 }));
  it("is the slope per week", () => expect(weeklyRate(steady)).toBeCloseTo(-0.7, 10));
  it("needs enough readings over enough days", () => {
    expect(weeklyRate(steady.slice(0, 2))).toBeNull();
    expect(weeklyRate(steady.slice(0, 5))).toBeNull(); // 4 days apart
    expect(weeklyRate(steady.slice(0, 8))).not.toBeNull();
  });
  it("only uses the window", () => expect(weeklyRate(steady, 1100)).toBeNull());
});

describe("goal periods", () => {
  const goal = (id: string, ratePct: number, pinnedAt: string, replacedAt: string | null): GoalPeriodInput => ({
    id,
    kcal: 2000,
    goalPreset: "custom",
    ratePct,
    pinnedAt,
    replacedAt,
  });
  const goals = [
    goal("b", 0.25, "2026-11-20T09:00:00Z", null),
    goal("a", -0.5, "2026-11-01T09:00:00Z", "2026-11-20T08:00:00Z"),
    goal("same-day", 0, "2026-11-20T08:00:00Z", "2026-11-20T09:00:00Z"),
  ];
  const periods = goalPeriods(goals, "UTC");

  it("orders goals and drops those that never owned a day", () => expect(periods.map((p) => p.id)).toEqual(["a", "b"]));
  it("finds the goal of a day", () => {
    expect(goalOnDay(periods, dayNumber("2026-10-31")!)).toBeNull();
    expect(goalOnDay(periods, dayNumber("2026-11-19")!)?.id).toBe("a");
    expect(goalOnDay(periods, dayNumber("2026-11-20")!)?.id).toBe("b");
    expect(goalOnDay(periods, dayNumber("2027-03-01")!)?.direction).toBe("bulk");
  });
  it("names directions", () => {
    expect(goalDirection(-0.5)).toBe("cut");
    expect(goalDirection(0)).toBe("maintain");
    expect(goalDirection(0.25)).toBe("bulk");
  });
});
