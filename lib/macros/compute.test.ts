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

  it("gives out protein, then fat per kg, then carbs with the rest", () => {
    const c = computeMacros(manual, null);
    // active: 1.6 g/kg × 70 kg = 112 g; balanced fat: 1 g/kg × 70 kg = 70 g.
    expect(c.split!.protein.grams).toBeCloseTo(112);
    expect(c.split!.protein.kcal).toBeCloseTo(448);
    expect(c.split!.fat.grams).toBeCloseTo(70);
    expect(c.split!.fat.kcal).toBeCloseTo(630);
    expect(c.split!.fat.perKg).toBeCloseTo(1);
    expect(c.split!.carbs.kcal).toBeCloseTo(2000 - 448 - 630);
    expect(c.split!.carbs.grams).toBeCloseTo((2000 - 448 - 630) / 4);
    const total = c.split!.protein.pct + c.split!.fat.pct + c.split!.carbs.pct;
    expect(total).toBeCloseTo(100);
  });

  it("can set fat as a share of calories instead", () => {
    const c = computeMacros({ ...manual, fatBy: "percent" }, null);
    // balanced diet style: 30 % of 2000 = 600 kcal.
    expect(c.fatSetting).toBe(30);
    expect(c.split!.fat.kcal).toBeCloseTo(600);
    expect(c.split!.carbs.kcal).toBeCloseTo(2000 - 448 - 600);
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
    const c = computeMacros({ ...manual, proteinPreset: "custom", proteinPerKg: "2", fatKgPreset: "custom", fatPerKg: "0.8" }, null);
    expect(c.proteinPerKg).toBe(2);
    expect(c.fatSetting).toBe(0.8);
    const pct = computeMacros({ ...manual, fatBy: "percent", fatPctPreset: "custom", fatPct: "25" }, null);
    expect(pct.fatSetting).toBe(25);
    // A custom value of the other fat mode is not checked.
    expect(computeMacros({ ...manual, fatPctPreset: "custom", fatPct: "abc" }, null).errors).toEqual({});
    const bad = computeMacros({ ...manual, proteinPreset: "custom", proteinPerKg: "9" }, null);
    expect(bad.errors.proteinPerKg).toBeDefined();
    expect(bad.split).toBeNull();
    expect(computeMacros({ ...manual, proteinPerKg: "9" }, null).errors).toEqual({});
  });

  it("cuts fat, then protein, when the goal is too small for them", () => {
    // 1200 kcal, 70 kg: protein 2.2 g/kg = 616 kcal, fat 1.3 g/kg = 819 kcal > 584 left.
    const tight = computeMacros({ ...manual, kcal: "1200", proteinPreset: "cutLifting", fatKgPreset: "higher" }, null);
    expect(tight.warnings).toMatchObject({ fatTrimmed: true, proteinCapped: false });
    expect(tight.split!.protein.kcal).toBeCloseTo(616);
    expect(tight.split!.fat.kcal).toBeCloseTo(1200 - 616);
    expect(tight.split!.carbs.grams).toBeCloseTo(0);
    expect(tight.fatTarget).toBeCloseTo(91);
    // 300 kg at 3.3 g/kg asks for 3960 kcal of protein alone.
    const over = computeMacros({ ...manual, kcal: "1500", weight: "300", proteinPreset: "custom", proteinPerKg: "3.3" }, null);
    expect(over.warnings.proteinCapped).toBe(true);
    expect(over.warnings.fatTrimmed).toBe(false);
    expect(over.split!.protein.kcal).toBeCloseTo(1500);
    expect(over.split!.fat.kcal).toBe(0);
  });

  it("flags too little fat", () => {
    const lowFat = computeMacros({ ...manual, kcal: "1200", weight: "120", fatBy: "percent", fatPctPreset: "lowerFat" }, null);
    expect(lowFat.warnings.lowFat).toBe(true);
    expect(computeMacros(manual, null).warnings).toEqual({ proteinCapped: false, fatTrimmed: false, lowFat: false });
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
    const h = hydrateMacros({ v: 1, source: "nope", proteinPreset: "strength", fatBy: "grams", fatKgPreset: 3, fatPctPreset: "keto", kcal: "2100" });
    expect(h).toEqual({ ...DEFAULT_MACROS, proteinPreset: "strength", fatPctPreset: "keto", kcal: "2100" });
  });
});
