import { describe, expect, it } from "vitest";
import { katchMcArdle, mifflinStJeor, tinsley } from "./bmr";
import { deeperTdee, kcalPer1000Steps, levelFromSteps, quickTdee, refinedTdee, sessionKcal, stepsKcal } from "./activity";
import { capGoalDelta, goalDelta, overrideDelta, rateFromDelta } from "./goal";
import { cmToFtIn, ftInToCm, kgToLb, lbToKg } from "./units";

describe("bmr", () => {
  it("mifflin male", () => expect(mifflinStJeor("male", 70, 175, 30)).toBeCloseTo(1648.75));
  it("mifflin female", () => expect(mifflinStJeor("female", 60, 165, 25)).toBeCloseTo(1345.25));
  it("katch", () => expect(katchMcArdle(80, 20)).toBeCloseTo(370 + 21.6 * 64));
  it("tinsley", () => expect(tinsley(80, 20)).toBeCloseTo(25.9 * 64 + 284));
});

describe("activity", () => {
  it("quick", () => expect(quickTdee(1000, "moderate")).toBeCloseTo(1550));
  it("level from steps", () => {
    expect(levelFromSteps(0)).toBe("sedentary");
    expect(levelFromSteps(4999)).toBe("sedentary");
    expect(levelFromSteps(5000)).toBe("light");
    expect(levelFromSteps(12000)).toBe("moderate");
    expect(levelFromSteps(15000)).toBe("very");
    expect(levelFromSteps(19999)).toBe("very");
    expect(levelFromSteps(20000)).toBe("extra");
    expect(levelFromSteps(50000)).toBe("extra");
  });
  it("kcal per 1000 steps", () => expect(kcalPer1000Steps(70, 175)).toBeCloseTo(0.5 * 70 * 0.72625));
  it("steps below baseline count zero", () => expect(stepsKcal(70, 175, 2000)).toBe(0));
  it("steps above baseline", () =>
    expect(stepsKcal(70, 175, 10500)).toBeCloseTo(8 * kcalPer1000Steps(70, 175)));
  it("session net MET", () => expect(sessionKcal("cardio", "moderate", 30, 70)).toBeCloseTo(6 * 70 * 0.5));
  it("refined", () => {
    const r = refinedTdee({ bmr: 1600, kg: 70, cm: 175, steps: 2500, gymPerWeek: 3, gymKcal: 280, cardioPerWeek: 2, cardioKcal: 350 });
    expect(r.base).toBeCloseTo(1920);
    expect(r.steps).toBe(0);
    expect(r.exercise).toBeCloseTo((840 + 700) / 7);
    expect(r.total).toBeCloseTo(1920 + 220);
  });
  it("deeper weekly average", () => {
    const d = deeperTdee({ bmr: 1600, kg: 70, cm: 175, minSteps: 2500, gymKcal: 300, cardioKcal: 400, gymDays: 2, cardioDays: 1, bothDays: 1 });
    expect(d.rest).toBeCloseTo(1920);
    expect(d.both).toBeCloseTo(2620);
    expect(d.restDays).toBe(3);
    expect(d.weeklyAverage).toBeCloseTo(1920 + (600 + 400 + 700) / 7);
    expect(d.overbooked).toBe(false);
  });
  it("deeper overbooked", () => {
    const d = deeperTdee({ bmr: 1600, kg: 70, cm: 175, minSteps: 0, gymKcal: 300, cardioKcal: 0, gymDays: 5, cardioDays: 3, bothDays: 0 });
    expect(d.overbooked).toBe(true);
    expect(d.restDays).toBe(0);
  });
});

describe("goal", () => {
  it("maintain", () => expect(goalDelta("maintain", 0.5, 80)).toBe(0));
  it("cut 0.5%/wk at 80 kg", () => expect(goalDelta("cut", 0.5, 80)).toBeCloseTo(-440));
  it("bulk", () => expect(goalDelta("bulk", 0.25, 80)).toBeCloseTo(220));
  it("override", () => expect(overrideDelta("subtract", 100)).toBe(-100));
  it("caps the goal at 25% of maintenance", () => {
    expect(capGoalDelta(-900, 2000)).toEqual({ delta: -500, capped: true });
    expect(capGoalDelta(300, 2000)).toEqual({ delta: 300, capped: false });
  });
  it("rate from delta", () => expect(rateFromDelta(-440, 80)).toBeCloseTo(-0.5));
});

describe("units", () => {
  it("lb roundtrip", () => expect(lbToKg(kgToLb(72))).toBeCloseTo(72));
  it("ft/in", () => {
    expect(ftInToCm(5, 10)).toBeCloseTo(177.8);
    expect(cmToFtIn(177.8)).toEqual({ ft: 5, inch: 10 });
  });
});
