import { describe, expect, it } from "vitest";
import { compute } from "../tdee/compute";
import { DEFAULT_STATE, type TdeeState } from "../tdee/state";
import { CHAPTERS, LAST_STEP, SLIDES, canAdvance, firstBlockedStep, type SlideId } from "./calories";
import { chapterRange, clampStep } from "./slides";

const complete: TdeeState = { ...DEFAULT_STATE, age: "30", weight: "70", heightCm: "175" };
const can = (id: SlideId, s: TdeeState) => canAdvance(id, s, compute(s));
const indexOf = (id: SlideId) => SLIDES.findIndex((s) => s.id === id);

describe("canAdvance", () => {
  it("never blocks info and choice slides", () => {
    for (const id of ["intro", "why", "custom", "units", "sex", "account"] as const) expect(can(id, DEFAULT_STATE)).toBe(true);
  });

  it("requires each body field to be filled and valid", () => {
    expect(can("age", DEFAULT_STATE)).toBe(false);
    expect(can("age", { ...DEFAULT_STATE, age: "12" })).toBe(false);
    expect(can("age", { ...DEFAULT_STATE, age: "30" })).toBe(true);
    expect(can("weight", { ...DEFAULT_STATE, weight: "70,5" })).toBe(true);
    expect(can("weight", { ...DEFAULT_STATE, weight: "abc" })).toBe(false);
    expect(can("height", { ...DEFAULT_STATE, heightCm: "175" })).toBe(true);
    expect(can("height", { ...DEFAULT_STATE, heightCm: "500" })).toBe(false);
  });

  it("is only blocked by its own field", () => {
    // An invalid weight does not block the age slide.
    expect(can("age", { ...DEFAULT_STATE, age: "30", weight: "abc" })).toBe(true);
  });

  it("checks imperial height in feet", () => {
    const imperial = { ...DEFAULT_STATE, unit: "imperial" as const };
    expect(can("height", imperial)).toBe(false);
    expect(can("height", { ...imperial, heightFt: "5", heightIn: "10" })).toBe(true);
    expect(can("height", { ...imperial, heightFt: "5", heightIn: "13" })).toBe(false);
  });

  it("only checks steps when the level comes from them", () => {
    expect(can("activity", { ...DEFAULT_STATE, quickBy: "level", steps: "abc" })).toBe(true);
    expect(can("activity", { ...DEFAULT_STATE, quickBy: "steps", steps: "" })).toBe(false);
    expect(can("activity", { ...DEFAULT_STATE, quickBy: "steps", steps: "8000" })).toBe(true);
  });

  it("needs a full computation to show the result", () => {
    expect(can("goal", DEFAULT_STATE)).toBe(false);
    expect(can("goal", complete)).toBe(true);
    expect(can("result", complete)).toBe(true);
  });
});

describe("firstBlockedStep", () => {
  it("stops at the first missing answer", () => {
    expect(firstBlockedStep(DEFAULT_STATE, compute(DEFAULT_STATE))).toBe(indexOf("age"));
    const noHeight = { ...complete, heightCm: "" };
    expect(firstBlockedStep(noHeight, compute(noHeight))).toBe(indexOf("height"));
  });
  it("lets a complete state reach the end", () => {
    expect(firstBlockedStep(complete, compute(complete))).toBe(LAST_STEP);
  });
});

describe("clampStep", () => {
  it("keeps steps in range", () => {
    expect(clampStep(-1, LAST_STEP)).toBe(0);
    expect(clampStep(99, LAST_STEP)).toBe(LAST_STEP);
    expect(clampStep(3, LAST_STEP)).toBe(3);
    expect(clampStep("3", LAST_STEP)).toBe(0);
    expect(clampStep(1.5, LAST_STEP)).toBe(0);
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
