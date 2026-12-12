import { describe, expect, it } from "vitest";
import { compute, parseNumber } from "./compute";
import { DEFAULT_STATE, hydrateState, type TdeeState } from "./state";

const base: TdeeState = { ...DEFAULT_STATE, age: "30", weight: "70", heightCm: "175" };

describe("compute", () => {
  it("parses comma decimals", () => expect(parseNumber("72,5")).toBe(72.5));
  it("is incomplete without body data", () => {
    const c = compute(DEFAULT_STATE);
    expect(c.bmr).toBeNull();
    expect(c.maintenance).toBeNull();
    expect(c.errors).toEqual({});
  });
  it("quick mode", () => {
    const c = compute(base);
    expect(c.equation).toBe("mifflin");
    expect(c.bmr).toBeCloseTo(1648.75);
    expect(c.maintenance).toBeCloseTo(1648.75 * 1.55);
    expect(c.quickLevel).toBe("moderate");
  });
  it("quick mode by steps", () => {
    const c = compute({ ...base, quickBy: "steps", level: "sedentary", steps: "22000" });
    expect(c.quickLevel).toBe("extra");
    expect(c.maintenance).toBeCloseTo(1648.75 * 1.9);
    const invalid = compute({ ...base, quickBy: "steps", steps: "abc" });
    expect(invalid.quickLevel).toBeNull();
    expect(invalid.maintenance).toBeNull();
    expect(invalid.errors.steps).toBeDefined();
  });
  it("switches to Katch-McArdle", () => {
    const c = compute({ ...base, useBodyFat: true, bodyFat: "20" });
    expect(c.equation).toBe("katch");
    expect(c.bmr).toBeCloseTo(370 + 21.6 * 56);
  });
  it("uses Tinsley 2019 for resistance-trained people", () => {
    const c = compute({ ...base, useBodyFat: true, bodyFat: "20", athlete: true });
    expect(c.equation).toBe("tinsley");
    expect(c.bmr).toBeCloseTo(25.9 * 56 + 284);
  });
  it("ignores the athlete flag without body fat", () => {
    expect(compute({ ...base, athlete: true }).equation).toBe("mifflin");
  });
  it("katch needs body fat", () => {
    expect(compute({ ...base, useBodyFat: true }).bmr).toBeNull();
  });
  it("imperial", () => {
    const c = compute({ ...base, unit: "imperial", weight: "154.32", heightFt: "5", heightIn: "9" });
    expect(c.body?.kg).toBeCloseTo(70, 1);
    expect(c.body?.cm).toBeCloseTo(175.26);
  });
  it("range error", () => {
    const c = compute({ ...base, age: "12" });
    expect(c.errors.age).toEqual({ kind: "range", min: 18, max: 100 });
    expect(c.bmr).toBeNull();
  });
  it("refined uses override kcal", () => {
    const c = compute({
      ...base,
      mode: "refined",
      steps: "2500",
      gym: { ...base.gym, perWeek: "7", useOverride: true, kcal: "200" },
      cardio: { ...base.cardio, perWeek: "0" },
    });
    expect(c.refined?.exercise).toBeCloseTo(200);
    expect(c.maintenance).toBeCloseTo(1648.75 * 1.2 + 200);
  });
  it("goal and override", () => {
    const c = compute({ ...base, goalPreset: "custom", goal: "cut", rate: "0.5", useOverride: true, overrideSign: "add", overrideKcal: "40" });
    expect(c.goalDelta).toBeCloseTo(-385);
    expect(c.adjustment).toBeCloseTo(-345);
    expect(c.ratePct).toBe(-0.5);
  });
  it("presets", () => {
    const c = compute({ ...base, goalPreset: "leanBulk" });
    expect(c.goalDelta).toBeCloseTo(192.5);
    expect(c.ratePct).toBe(0.25);
  });
  it("lists every scenario sorted from cut to bulk", () => {
    const c = compute(base);
    expect(c.scenarios.map((x) => x.id)).toEqual(["aggressiveCut", "cut", "leanCut", "maintain", "leanBulk", "bulk"]);
    const maintain = c.scenarios.find((x) => x.id === "maintain")!;
    expect(maintain.target).toBeCloseTo(c.maintenance!);
    // −1 %/week = −770 kcal = 30 % of maintenance → capped at 25 %.
    expect(c.scenarios[0]).toMatchObject({ capped: true });
    expect(c.scenarios[0].target).toBeCloseTo(c.maintenance! * 0.75);
    expect(c.scenarios[1].target).toBeCloseTo(c.maintenance! - 385);
    expect(c.scenarios.filter((x) => x.capped).length).toBe(1);
  });
  it("ignores the custom adjustment until enabled", () => {
    expect(compute({ ...base, overrideSign: "add", overrideKcal: "300" }).adjustment).toBe(0);
  });
  it("caps aggressive cuts for small sedentary people", () => {
    const c = compute({ ...DEFAULT_STATE, sex: "female", age: "35", weight: "55", heightCm: "160", level: "sedentary", goalPreset: "aggressiveCut" });
    expect(c.goalCapped).toBe(true);
    expect(c.goalDelta).toBeCloseTo(-0.25 * c.maintenance!);
    expect(c.ratePct).toBeGreaterThan(-1);
    expect(c.scenarios[0]).toMatchObject({ id: "aggressiveCut", capped: true });
    expect(c.scenarios.find((x) => x.id === "leanCut")?.capped).toBe(false);
  });
  it("adds the custom scenario when selected", () => {
    const c = compute({ ...base, goalPreset: "custom", goal: "bulk", rate: "0.75" });
    expect(c.scenarios.map((x) => x.id)).toContain("custom");
    expect(c.scenarios.at(-1)?.id).toBe("custom");
  });
  it("hydrate drops bad data", () => {
    expect(hydrateState({ v: 2 })).toBe(DEFAULT_STATE);
    const h = hydrateState({ v: 1, age: 5, weight: "80", gym: { perWeek: "4", intensity: 3 }, cardio: { intensity: "extreme" }, mode: "nope" });
    expect(h.cardio.intensity).toBe("moderate");
    expect(h.mode).toBe("quick");
    expect(hydrateState({ v: 1, goal: "maintain", goalPreset: "leanCut" })).toMatchObject({ goal: "cut", goalPreset: "leanCut" });
    expect(h.age).toBe("");
    expect(h.weight).toBe("80");
    expect(h.gym.perWeek).toBe("4");
    expect(h.gym.intensity).toBe("moderate");
  });
});
