import { describe, expect, it } from "vitest";
import { compute } from "../tdee/compute";
import { DEFAULT_STATE } from "../tdee/state";
import { lbToKg } from "../tdee/units";
import { calculatorGoal, computeMacros } from "./compute";
import { DEFAULT_MACROS, hydrateMacros, type MacroState } from "./state";

const manual: MacroState = { ...DEFAULT_MACROS, source: "manual", kcal: "2000", weight: "70" };
const calc = { kcal: 2500, kg: 80, unit: "metric" as const };

describe("computeMacros", () => {
  it("is incomplete without a goal or a weight", () => {
    const c = computeMacros(DEFAULT_MACROS, null);
    expect(c.from).toBe("manual");
    expect(c.split).toBeNull();
    expect(c.errors).toEqual({});
  });

  it("splits a goal: protein per kg, fat as a share, carbs the rest", () => {
    const c = computeMacros(manual, null);
    // active: 1.6 g/kg × 70 kg = 112 g; balanced: 30 % of 2000 = 600 kcal.
    expect(c.split!.protein.grams).toBeCloseTo(112);
    expect(c.split!.protein.kcal).toBeCloseTo(448);
    expect(c.split!.fat.kcal).toBeCloseTo(600);
    expect(c.split!.fat.grams).toBeCloseTo(600 / 9);
    expect(c.split!.carbs.kcal).toBeCloseTo(2000 - 448 - 600);
    expect(c.split!.carbs.grams).toBeCloseTo((2000 - 448 - 600) / 4);
    const total = c.split!.protein.pct + c.split!.fat.pct + c.split!.carbs.pct;
    expect(total).toBeCloseTo(100);
  });

  it("uses the calculator when it is complete, and falls back to manual otherwise", () => {
    const c = computeMacros(DEFAULT_MACROS, calc);
    expect(c.from).toBe("calculator");
    expect(c.kcal).toBe(2500);
    expect(c.split!.protein.grams).toBeCloseTo(1.6 * 80);
    expect(computeMacros(manual, calc).kcal).toBe(2000);
    expect(computeMacros({ ...DEFAULT_MACROS, kcal: "1800", weight: "60" }, null).kcal).toBe(1800);
  });

  it("reads the calculator's target and weight", () => {
    expect(calculatorGoal(DEFAULT_STATE, compute(DEFAULT_STATE))).toBeNull();
    const state = { ...DEFAULT_STATE, age: "30", weight: "70", heightCm: "175", goalPreset: "cut" as const };
    const comp = compute(state);
    expect(calculatorGoal(state, comp)).toEqual({ kcal: comp.maintenance! + comp.adjustment, kg: 70, unit: "metric" });
  });

  it("converts an imperial weight", () => {
    const c = computeMacros({ ...manual, unit: "imperial", weight: "154" }, null);
    expect(c.kg).toBeCloseTo(lbToKg(154));
  });

  it("uses custom values only with the custom presets", () => {
    const c = computeMacros({ ...manual, proteinPreset: "custom", proteinPerKg: "2", fatPreset: "custom", fatPct: "25" }, null);
    expect(c.proteinPerKg).toBe(2);
    expect(c.fatPct).toBe(25);
    const bad = computeMacros({ ...manual, proteinPreset: "custom", proteinPerKg: "9" }, null);
    expect(bad.errors.proteinPerKg).toBeDefined();
    expect(bad.split).toBeNull();
    expect(computeMacros({ ...manual, proteinPerKg: "9" }, null).errors).toEqual({});
  });

  it("flags a split without room for carbs, and too little fat", () => {
    const keto = computeMacros({ ...manual, kcal: "1200", proteinPreset: "cutLifting", fatPreset: "keto" }, null);
    expect(keto.warnings.noCarbs).toBe(true);
    expect(keto.split!.carbs.grams).toBe(0);
    const lowFat = computeMacros({ ...manual, kcal: "1200", weight: "120", fatPreset: "lowerFat" }, null);
    expect(lowFat.warnings.lowFat).toBe(true);
    expect(computeMacros(manual, null).warnings).toEqual({ noCarbs: false, lowFat: false });
  });

  it("rejects goals out of range", () => {
    expect(computeMacros({ ...manual, kcal: "200" }, null).errors.kcal).toBeDefined();
    expect(computeMacros({ ...manual, weight: "abc" }, null).errors.weight).toBeDefined();
  });
});

describe("hydrateMacros", () => {
  it("drops malformed values", () => {
    expect(hydrateMacros(null)).toEqual(DEFAULT_MACROS);
    expect(hydrateMacros({ v: 2 })).toEqual(DEFAULT_MACROS);
    const h = hydrateMacros({ v: 1, source: "nope", proteinPreset: "strength", fatPreset: 3, kcal: "2100" });
    expect(h).toEqual({ ...DEFAULT_MACROS, proteinPreset: "strength", kcal: "2100" });
  });
});
