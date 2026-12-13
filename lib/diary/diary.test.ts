import { describe, expect, it } from "vitest";
import { groupByHour } from "./aggregate";
import { addDays, isDiaryDay, isTimeZone, localNow, minuteToTime, timeToMinute } from "./day";
import { parseAmount, parsePortion, parseQuickInput, parseWhen } from "./input";

const now = new Date("2026-12-13T12:00:00Z");
const e = (minute: number, kcal: number | null, protein: number | null = null) => ({ minute, kcal, protein, carbs: null, fat: null });

describe("groupByHour", () => {
  it("groups by hour in time order, with totals", () => {
    const groups = groupByHour([e(8 * 60 + 40, 200, 10), e(8 * 60 + 15, 100), e(12 * 60, 500)]);
    expect(groups.map((g) => g.type)).toEqual(["hour", "gap", "hour"]);
    const first = groups[0];
    expect(first.type === "hour" && first.entries.map((x) => x.minute)).toEqual([495, 520]);
    expect(first.type === "hour" && first.totals).toMatchObject({ kcal: 300, protein: 10 });
    expect(groups[1]).toEqual({ type: "gap", from: 9, to: 11 });
  });
  it("puts no gap between consecutive hours", () => {
    expect(groupByHour([e(60, 1), e(120, 1)]).map((g) => g.type)).toEqual(["hour", "hour"]);
  });
  it("is empty for an empty day", () => expect(groupByHour([])).toEqual([]));
});

describe("days and times", () => {
  it("knows the local day and minute", () => {
    expect(localNow(now, "Europe/Paris")).toEqual({ day: "2026-12-13", minute: 13 * 60 });
    expect(localNow(new Date("2026-12-13T23:30:00Z"), "Asia/Tokyo")).toEqual({ day: "2026-12-14", minute: 8 * 60 + 30 });
  });
  it("validates time zones", () => {
    expect(isTimeZone("Europe/Warsaw")).toBe(true);
    expect(isTimeZone("Not/AZone")).toBe(false);
    expect(isTimeZone("UTC; drop")).toBe(false);
  });
  it("shifts days across months", () => expect(addDays("2026-12-31", 1)).toBe("2027-01-01"));
  it("bounds the days the diary shows", () => {
    expect(isDiaryDay("2026-12-13", "2026-12-13")).toBe(true);
    expect(isDiaryDay("2026-12-14", "2026-12-13")).toBe(false);
    expect(isDiaryDay("1999-12-31", "2026-12-13")).toBe(false);
    expect(isDiaryDay("2026-02-30", "2026-12-13")).toBe(false);
  });
  it("converts times", () => {
    expect(timeToMinute("08:15")).toBe(495);
    expect(timeToMinute("23:59:30")).toBe(1439);
    expect(timeToMinute("24:00")).toBeNull();
    expect(minuteToTime(495)).toBe("08:15");
  });
});

describe("parseWhen", () => {
  it("accepts today and tomorrow, not later", () => {
    expect(parseWhen({ date: "2026-12-14", time: "07:00" }, now)).toEqual({ ok: true, day: "2026-12-14", minute: 420 });
    expect(parseWhen({ date: "2026-12-15", time: "07:00" }, now)).toEqual({ ok: false, error: "date" });
  });
  it("rejects bad times", () => expect(parseWhen({ date: "2026-12-13", time: "7h" }, now)).toEqual({ ok: false, error: "time" }));
});

describe("parseAmount", () => {
  it("reads optional numbers with a decimal comma", () => {
    expect(parseAmount("", 10)).toBeNull();
    expect(parseAmount(undefined, 10)).toBeNull();
    expect(parseAmount("2,5", 10)).toBe(2.5);
    expect(parseAmount("11", 10)).toBe("error");
    expect(parseAmount("-1", 10)).toBe("error");
    expect(parseAmount("1e2", 1000)).toBe("error");
  });
});

describe("parseQuickInput", () => {
  it("accepts any subset of values, zero included", () => {
    expect(parseQuickInput({ kcal: "350", protein: "", carbs: undefined, fat: "0" })).toEqual({ ok: true, totals: { kcal: 350, protein: null, carbs: null, fat: 0 } });
  });
  it("needs at least one value", () => expect(parseQuickInput({ kcal: "", protein: "", carbs: "", fat: "" })).toEqual({ ok: false, error: "empty" }));
  it("names the bad field", () => expect(parseQuickInput({ kcal: "100", protein: "abc", carbs: "", fat: "" })).toEqual({ ok: false, error: "protein" }));
});

describe("parsePortion", () => {
  it("accepts positive quantities in known units", () => {
    expect(parsePortion({ quantity: "150", unit: "g" })).toEqual({ ok: true, quantity: 150, unit: "g" });
    expect(parsePortion({ quantity: "1,5", unit: "serving" })).toEqual({ ok: true, quantity: 1.5, unit: "serving" });
  });
  it("rejects zero, too much or unknown units", () => {
    for (const p of [{ quantity: "0", unit: "g" }, { quantity: "101", unit: "serving" }, { quantity: "10", unit: "cup" }]) {
      expect(parsePortion(p)).toEqual({ ok: false, error: "quantity" });
    }
  });
});
