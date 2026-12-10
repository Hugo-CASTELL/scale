import { describe, expect, it } from "vitest";
import { compute } from "../tdee/compute";
import { DEFAULT_STATE, type TdeeState } from "../tdee/state";
import { activeDays, compareGoal, summarizeGoal } from "./summary";

const base: TdeeState = { ...DEFAULT_STATE, age: "30", weight: "70", heightCm: "175" };

describe("summarizeGoal", () => {
  it("is null while the form is incomplete", () => expect(summarizeGoal(DEFAULT_STATE)).toBeNull());

  it("matches the calculator target", () => {
    const state: TdeeState = { ...base, goalPreset: "cut" };
    const c = compute(state);
    const s = summarizeGoal(state)!;
    expect(s.kcal).toBe(Math.round(c.maintenance! + c.adjustment));
    expect(s.maintenance).toBe(Math.round(c.maintenance!));
    expect(s.bmr).toBe(Math.round(c.bmr!));
    expect(s.goalPreset).toBe("cut");
    expect(s.ratePct).toBeLessThan(0);
    expect(s.mode).toBe("quick");
    expect(s.weightKg).toBe(70);
  });

  it("stores the weight in kg for imperial input", () => {
    const s = summarizeGoal({ ...base, unit: "imperial", weight: "154", heightFt: "5", heightIn: "9" })!;
    expect(s.weightKg).toBe(69.85);
  });
});

describe("compareGoal", () => {
  it("returns goal minus reference", () => {
    const a = summarizeGoal({ ...base, goalPreset: "bulk" })!;
    const b = summarizeGoal({ ...base, goalPreset: "maintain" })!;
    const d = compareGoal(a, b);
    expect(d.kcal).toBe(a.kcal - b.kcal);
    expect(d.kcal).toBeGreaterThan(0);
    expect(d.maintenance).toBe(0);
    expect(d.weightKg).toBe(0);
  });
});

describe("activeDays", () => {
  it("counts whole days", () => {
    expect(activeDays("2026-12-01T10:00:00Z", "2026-12-04T09:00:00Z")).toBe(2);
    expect(activeDays("2026-12-01T10:00:00Z", "2026-12-01T12:00:00Z")).toBe(0);
  });
  it("never goes negative", () => expect(activeDays("2026-12-02T00:00:00Z", "2026-12-01T00:00:00Z")).toBe(0));
});
