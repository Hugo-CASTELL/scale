import { describe, expect, it } from "vitest";
import { emptyProfile, hydrateProfile, microInUnit, portionUnits, resolveAmount, scaleProfile, sumTotals } from "./nutrients";

describe("scaleProfile", () => {
  it("scales every known value and keeps unknown ones null", () => {
    const per100 = { ...emptyProfile(), kcal: 539, protein: 6.3, fat: 0, micros: { iron: 0.004 } };
    const portion = scaleProfile(per100, 15);
    expect(portion).toMatchObject({ kcal: 80.9, protein: 0.945, fat: 0, carbs: null, salt: null });
    expect(portion.micros.iron).toBeCloseTo(0.0006);
  });
});

describe("resolveAmount", () => {
  it("takes g/ml as they are", () => expect(resolveAmount(150, "g", null)).toBe(150));
  it("resolves servings through their size", () => expect(resolveAmount(1.5, "serving", 30)).toBe(45));
  it("can't resolve servings of unknown size", () => expect(resolveAmount(1, "serving", null)).toBeNull());
  it("rejects empty or invalid quantities", () => {
    for (const q of [0, -1, NaN, Infinity]) expect(resolveAmount(q, "g", null)).toBeNull();
  });
});

describe("portionUnits", () => {
  it("offers servings only when their size is known", () => {
    expect(portionUnits("ml", 250)).toEqual(["ml", "serving"]);
    expect(portionUnits("g", null)).toEqual(["g"]);
  });
});

describe("sumTotals", () => {
  it("adds known values and flags the missing ones", () => {
    const sum = sumTotals([
      { kcal: 100, protein: 5, carbs: null, fat: 1 },
      { kcal: 50.5, protein: null, carbs: null, fat: 0 },
    ]);
    expect(sum).toMatchObject({ kcal: 150.5, protein: 5, carbs: null, fat: 1 });
    expect(sum.partial).toEqual({ kcal: false, protein: true, carbs: false, fat: false });
  });
  it("is all null for nothing", () => expect(sumTotals([])).toMatchObject({ kcal: null, protein: null, carbs: null, fat: null }));
});

describe("hydrateProfile", () => {
  it("drops malformed values", () => {
    const p = hydrateProfile({ kcal: 10, protein: "x", fat: -1, micros: { iron: 0.1, bogus: 3, zinc: "1" } });
    expect(p).toMatchObject({ kcal: 10, protein: null, fat: null, micros: { iron: 0.1 } });
  });
});

describe("microInUnit", () => {
  it("shows grams in the nutrient's unit", () => {
    expect(microInUnit("vitaminC", 0.0006)).toEqual({ value: expect.closeTo(0.6), unit: "mg" });
    expect(microInUnit("vitaminD", 2e-6)).toEqual({ value: expect.closeTo(2), unit: "µg" });
  });
});
