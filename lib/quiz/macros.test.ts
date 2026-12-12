import { describe, expect, it } from "vitest";
import { computeMacros } from "../macros/compute";
import { DEFAULT_MACROS, type MacroState } from "../macros/state";
import { CHAPTERS, LAST_STEP, SLIDES, canAdvance, firstBlockedStep, type SlideId } from "./macros";
import { chapterRange } from "./slides";

const manual: MacroState = { ...DEFAULT_MACROS, source: "manual", kcal: "2000", weight: "70" };
const calc = { kcal: 2400, kg: 75, unit: "metric" as const };
const can = (id: SlideId, s: MacroState, c = null as typeof calc | null) => canAdvance(id, computeMacros(s, c));
const indexOf = (id: SlideId) => SLIDES.findIndex((s) => s.id === id);

describe("canAdvance", () => {
  it("never blocks the explainers", () => {
    for (const id of ["intro", "plate", "next"] as const) expect(can(id, DEFAULT_MACROS)).toBe(true);
  });

  it("needs a valid goal and weight", () => {
    expect(can("calories", DEFAULT_MACROS)).toBe(false);
    expect(can("calories", { ...manual, kcal: "50" })).toBe(false);
    expect(can("calories", { ...manual, weight: "" })).toBe(false);
    expect(can("calories", manual)).toBe(true);
  });

  it("takes both from a complete calculator", () => {
    expect(can("calories", DEFAULT_MACROS, calc)).toBe(true);
    // Chose to type their own: the calculator no longer counts.
    expect(can("calories", { ...DEFAULT_MACROS, source: "manual" }, calc)).toBe(false);
  });

  it("needs a valid custom protein amount", () => {
    expect(can("training", { ...manual, proteinPreset: "custom", proteinPerKg: "9" })).toBe(false);
    expect(can("training", { ...manual, proteinPreset: "custom", proteinPerKg: "2" })).toBe(true);
  });

  it("needs a valid custom fat amount or share", () => {
    expect(can("fat", { ...manual, fatKgPreset: "custom", fatPerKg: "" })).toBe(false);
    expect(can("fat", { ...manual, fatBy: "percent", fatPctPreset: "custom", fatPct: "25" })).toBe(true);
  });

  it("needs a complete split to show the result", () => {
    expect(can("result", manual)).toBe(true);
    expect(can("result", { ...manual, fatKgPreset: "custom", fatPerKg: "abc" })).toBe(false);
  });
});

describe("firstBlockedStep", () => {
  it("stops at the goal until it is known", () => {
    expect(firstBlockedStep(computeMacros(DEFAULT_MACROS, null))).toBe(indexOf("calories"));
    expect(firstBlockedStep(computeMacros(manual, null))).toBe(LAST_STEP);
  });
});

describe("chapters", () => {
  it("cover every slide, each in one unbroken run, in order", () => {
    let next = 0;
    for (const chapter of CHAPTERS) {
      const { first, last } = chapterRange(SLIDES, chapter);
      expect(first).toBe(next);
      for (let i = first; i <= last; i++) expect(SLIDES[i].chapter).toBe(chapter);
      next = last + 1;
    }
    expect(next).toBe(SLIDES.length);
  });
});
