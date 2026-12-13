import { describe, expect, it } from "vitest";
import { nameRows, uuidv7 } from "./store";

describe("nameRows", () => {
  it("indexes each name normalized, with the brand for matching", () => {
    expect(nameRows("id", { names: [{ lang: "fr", name: "Lait demi-écrémé" }, { lang: "pl", name: "Mleko" }], brand: "Lactel" })).toEqual([
      { foodId: "id", lang: "fr", name: "Lait demi-écrémé", norm: "lait demi ecreme", search: "lait demi ecreme lactel" },
      { foodId: "id", lang: "pl", name: "Mleko", norm: "mleko", search: "mleko lactel" },
    ]);
  });

  it("doesn't repeat a brand the name already has, and skips names with no letters", () => {
    expect(nameRows("id", { names: [{ lang: "en", name: "Nutella" }, { lang: "xx", name: "—" }], brand: "Nutella" })).toEqual([
      { foodId: "id", lang: "en", name: "Nutella", norm: "nutella", search: "nutella" },
    ]);
  });
});

describe("uuidv7", () => {
  it("is a version 7 UUID ordered by time", () => {
    const a = uuidv7(1_700_000_000_000);
    const b = uuidv7(1_700_000_000_001);
    expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(a < b).toBe(true);
  });
});
