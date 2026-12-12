import { describe, expect, it } from "vitest";
import { isActive, matchesSearch, normalizeSearch } from "./nav";

describe("normalizeSearch", () => {
  it("drops case and accents", () => {
    expect(normalizeSearch("  Calorías ")).toBe("calorias");
    expect(normalizeSearch("Żółć")).toBe("zolc");
  });
});

describe("matchesSearch", () => {
  it("matches everything on an empty query", () => {
    expect(matchesSearch("   ", "Macro calculator")).toBe(true);
  });
  it("matches the title regardless of accents and case", () => {
    expect(matchesSearch("calo", "Quiz de l'objectif calorique")).toBe(true);
    expect(matchesSearch("KALKULATOR", "Kalkulator makroskładników")).toBe(true);
    expect(matchesSearch("skladnik", "Kalkulator makroskładników")).toBe(true);
  });
  it("matches keywords", () => {
    expect(matchesSearch("maintenance", "TDEE calculator", "calories, maintenance, burn")).toBe(true);
  });
  it("needs every word", () => {
    expect(matchesSearch("macro quiz", "Macros quiz")).toBe(true);
    expect(matchesSearch("macro weight", "Macros quiz")).toBe(false);
  });
});

describe("isActive", () => {
  it("matches the page and its sub-pages only", () => {
    expect(isActive("/tdee", "/tdee")).toBe(true);
    expect(isActive("/quiz/macros", "/quiz")).toBe(true);
    expect(isActive("/tdeex", "/tdee")).toBe(false);
  });
});
