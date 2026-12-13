import { describe, expect, it } from "vitest";
import { normalizeSearch, searchTokens } from "./normalize";

describe("normalizeSearch", () => {
  it("ignores case, accents and punctuation", () => {
    expect(normalizeSearch("Lait demi-écrémé")).toBe("lait demi ecreme");
    expect(normalizeSearch("  CRÈME   brûlée! ")).toBe("creme brulee");
  });

  it("folds letters that have no accent to strip", () => {
    expect(normalizeSearch("Masło ŁACIATE")).toBe("maslo laciate");
    expect(normalizeSearch("Straße")).toBe("strasse");
    expect(normalizeSearch("Œufs")).toBe("oeufs");
  });

  it("keeps letters and digits of any script", () => {
    expect(normalizeSearch("Молоко 3,2%")).toBe("молоко 3 2");
    expect(normalizeSearch("碳水平衡")).toBe("碳水平衡");
  });
});

describe("searchTokens", () => {
  it("splits a query into distinct words", () => {
    expect(searchTokens("Lait lait  écrémé")).toEqual(["lait", "ecreme"]);
    expect(searchTokens("-- ")).toEqual([]);
  });
});
