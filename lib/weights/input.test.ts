import { describe, expect, it } from "vitest";
import { kgToLb } from "../tdee/units";
import { parseWeightInput } from "./input";

const now = new Date("2026-12-10T12:00:00Z");
const parse = (date: unknown, weight: unknown, unit: unknown = "metric") => parseWeightInput({ date, weight, unit }, now);

describe("parseWeightInput", () => {
  it("accepts a metric weight", () => expect(parse("2026-12-10", "72.4")).toEqual({ ok: true, date: "2026-12-10", weightKg: 72.4, unit: "metric", bodyFatPct: null, bodyFatMethod: null, measuredAt: null }));
  it("accepts a decimal comma", () => expect(parse("2026-12-10", "72,4")).toMatchObject({ ok: true, weightKg: 72.4 }));
  it("converts pounds and keeps them exact", () => {
    const r = parse("2026-12-10", "160.2", "imperial");
    expect(r.ok && Math.round(kgToLb(r.weightKg) * 10) / 10).toBe(160.2);
  });
  it("allows tomorrow (time zones ahead of UTC) but not later", () => {
    expect(parse("2026-12-11", "70").ok).toBe(true);
    expect(parse("2026-12-12", "70")).toEqual({ ok: false, error: "date" });
  });
  it("rejects bad dates", () => {
    expect(parse("2026-02-30", "70")).toEqual({ ok: false, error: "date" });
    expect(parse("1999-12-31", "70")).toEqual({ ok: false, error: "date" });
    expect(parse(undefined, "70")).toEqual({ ok: false, error: "date" });
  });
  it("rejects weights out of range or malformed", () => {
    for (const w of ["", "abc", "29", "301", "1e2", "-70", "70.123", "Infinity"]) expect(parse("2026-12-10", w)).toEqual({ ok: false, error: "weight" });
  });

});

describe("parseWeightInput body fat", () => {
  const withFat = (bodyFatMethod: unknown, bodyFat: unknown) =>
    parseWeightInput({ date: "2026-12-10", weight: "72.4", unit: "metric", bodyFatMethod, bodyFat }, now);

  it("ignores the value without a method", () => {
    expect(withFat(undefined, "18")).toMatchObject({ ok: true, bodyFatPct: null, bodyFatMethod: null });
    expect(withFat("none", "18")).toMatchObject({ ok: true, bodyFatPct: null, bodyFatMethod: null });
  });
  it("accepts a scale reading with a decimal comma", () => expect(withFat("scale", "18,4")).toMatchObject({ ok: true, bodyFatPct: 18.4, bodyFatMethod: "scale" }));
  it("rejects scale readings out of range or malformed", () => {
    for (const v of ["", "2", "61", "70", "18.45", "abc", "-5"]) expect(withFat("scale", v)).toEqual({ ok: false, error: "bodyFat" });
  });
  it("accepts band midpoints and custom visual estimates", () => {
    expect(withFat("visual", "16")).toMatchObject({ ok: true, bodyFatPct: 16, bodyFatMethod: "visual" });
    expect(withFat("visual", "4,5")).toMatchObject({ ok: true, bodyFatPct: 4.5, bodyFatMethod: "visual" });
    for (const v of ["", "2", "61", "4.55"]) expect(withFat("visual", v)).toEqual({ ok: false, error: "bodyFat" });
  });
});

describe("parseWeightInput time", () => {
  const withTime = (measuredAt: unknown) => parseWeightInput({ date: "2026-12-10", weight: "70", unit: "metric", measuredAt }, now);
  it("keeps a time on the same day", () => expect(withTime("2026-12-10T07:30:00.000+01:00")).toMatchObject({ ok: true, measuredAt: "2026-12-10T06:30:00.000Z" }));
  it("accepts the day's morning far east of UTC", () => expect(withTime("2026-12-09T20:00:00.000Z").ok).toBe(true));
  it("rejects a time on another day", () => expect(withTime("2026-12-12T08:00:00.000Z")).toEqual({ ok: false, error: "time" }));
  it("rejects garbage", () => expect(withTime("soon")).toEqual({ ok: false, error: "time" }));
});
