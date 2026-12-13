import { describe, expect, it } from "vitest";
import { parseCategoryTaxonomy, parseDeltaIndex, planDeltas } from "./feeds";

const INDEX = `openfoodfacts_products_1797057873_1797143669.json.gz
openfoodfacts_products_1796971669_1797057873.json.gz
not-a-delta.txt

openfoodfacts_products_1796885154_1796971669.json.gz`;

describe("parseDeltaIndex", () => {
  it("lists the delta files oldest first, ignoring anything else", () => {
    const files = parseDeltaIndex(INDEX);
    expect(files.map((f) => f.name)).toEqual([
      "openfoodfacts_products_1796885154_1796971669.json.gz",
      "openfoodfacts_products_1796971669_1797057873.json.gz",
      "openfoodfacts_products_1797057873_1797143669.json.gz",
    ]);
    expect(files[0].start).toEqual(new Date(1796885154 * 1000));
    expect(files[0].end).toEqual(new Date(1796971669 * 1000));
  });
});

describe("planDeltas", () => {
  const files = parseDeltaIndex(INDEX);

  it("applies every delta when nothing was imported yet", () => {
    expect(planDeltas(files, null)).toEqual({ files, gapFrom: null });
  });

  it("applies only the deltas ending after the cursor", () => {
    const plan = planDeltas(files, new Date(1796971669 * 1000));
    expect(plan.files.map((f) => f.end.getTime() / 1000)).toEqual([1797057873, 1797143669]);
    expect(plan.gapFrom).toBeNull();
  });

  it("applies a delta the cursor falls inside (products are upserted: no harm)", () => {
    expect(planDeltas(files, new Date(1796900000 * 1000)).files).toHaveLength(3);
  });

  it("reports a gap when the deltas start after the cursor", () => {
    const cursor = new Date(1796000000 * 1000);
    expect(planDeltas(files, cursor).gapFrom).toEqual(cursor);
  });

  it("has nothing to do when up to date", () => {
    expect(planDeltas(files, new Date(1797143669 * 1000)).files).toEqual([]);
  });
});

describe("parseCategoryTaxonomy", () => {
  it("reads every category's name in every language (xx: all languages), normalized", () => {
    const rows = parseCategoryTaxonomy({
      "en:milks": { name: { en: "Milks", fr: "Laits", pl: "Mleko", de: "Milch", es: "Leches", xx: "x", "zh-hant": "牛奶" }, parents: ["en:dairies"] },
      "en:semi-skimmed-milks": { name: { fr: "Laits demi-écrémés" } },
      "Bad tag": { name: { en: "Nope" } },
      "en:no-names": {},
    });
    expect(rows).toEqual([
      { tag: "en:milks", lang: "en", name: "Milks", norm: "milks" },
      { tag: "en:milks", lang: "fr", name: "Laits", norm: "laits" },
      { tag: "en:milks", lang: "pl", name: "Mleko", norm: "mleko" },
      { tag: "en:milks", lang: "de", name: "Milch", norm: "milch" },
      { tag: "en:milks", lang: "es", name: "Leches", norm: "leches" },
      { tag: "en:milks", lang: "xx", name: "x", norm: "x" },
      { tag: "en:semi-skimmed-milks", lang: "fr", name: "Laits demi-écrémés", norm: "laits demi ecremes" },
    ]);
  });

  it("reads nothing from something else", () => {
    expect(parseCategoryTaxonomy(null)).toEqual([]);
    expect(parseCategoryTaxonomy([1, 2])).toEqual([]);
  });
});
