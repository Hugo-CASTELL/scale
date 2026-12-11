import { describe, expect, it } from "vitest";
import { computeBodyFatTrend, visualBandOf, VISUAL_BANDS } from "./bodyFat";
import { TREND_ALPHA } from "./trend";

describe("VISUAL_BANDS", () => {
  it("are ordered, contiguous, and each midpoint lies in its band", () => {
    for (const bands of Object.values(VISUAL_BANDS)) {
      bands.forEach((b, i) => {
        expect(b.mid).toBeGreaterThanOrEqual(b.min);
        if (b.max !== null) expect(b.mid).toBeLessThanOrEqual(b.max);
        if (i > 0) expect(b.min).toBe(bands[i - 1].max! + 1);
      });
      expect(bands.at(-1)!.max).toBeNull();
    }
  });
  it("finds every band back from its midpoint", () => {
    for (const [sex, bands] of Object.entries(VISUAL_BANDS)) {
      for (const b of bands) expect(visualBandOf(sex as "male" | "female", b.mid)).toEqual({ sex, band: b });
    }
  });
  it("finds the band of a stored value, preferring the given sex", () => {
    expect(visualBandOf("female", 16)).toMatchObject({ sex: "female", band: { id: "1" } });
    expect(visualBandOf("male", 16)).toMatchObject({ sex: "male", band: { id: "3" } });
    expect(visualBandOf("male", 45)).toMatchObject({ sex: "female", band: { id: "7" } });
  });
  it("treats any other value as custom", () => {
    expect(visualBandOf("male", 4.5)).toBeNull();
    expect(visualBandOf("female", 17)).toBeNull();
  });
});

describe("computeBodyFatTrend", () => {
  const e = (date: string, pct: number | null, method: "visual" | "scale" | null) => ({ date, bodyFatPct: pct, bodyFatMethod: method });

  it("skips days without body fat", () => {
    expect(computeBodyFatTrend([e("2026-12-01", null, null), e("2026-12-02", 20, "scale")])).toHaveLength(1);
  });
  it("smooths scale readings only", () => {
    const pts = computeBodyFatTrend([
      e("2026-12-01", 16, "visual"),
      e("2026-12-02", 20, "scale"),
      e("2026-12-03", 31, "visual"),
      e("2026-12-04", 22, "scale"),
    ]);
    expect(pts.map((p) => p.trendPct)).toEqual([null, 20, 20, 22 + (20 - 22) * (1 - TREND_ALPHA) ** 2]);
    expect(pts.map((p) => p.method)).toEqual(["visual", "scale", "visual", "scale"]);
  });
});
