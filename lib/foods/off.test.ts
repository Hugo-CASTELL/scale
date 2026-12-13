import { describe, expect, it } from "vitest";
import cola from "./fixtures/off-cola.json";
import exported from "./fixtures/off-export-product.json";
import nutella from "./fixtures/off-nutella.json";
import { imageFolder, mapOffProduct, nameFor } from "./off";

describe("mapOffProduct", () => {
  it("maps a spread given per 100 g", () => {
    const food = mapOffProduct(nutella)!;
    expect(food).toMatchObject({ name: "Nutella", brand: "Ferrero", barcode: "3017620422003", basis: "g", source: "off", sourceId: "3017620422003" });
    expect(food.nutrients).toMatchObject({ kcal: 539, protein: 6.3, carbs: 57.5, fat: 30.9, fiber: 0, sugars: 56.3, saturatedFat: 10.6, salt: 0.107 });
    expect(food.imageUrl).toMatch(/^https:\/\/images\.openfoodfacts\.org\//);
    expect(food.sourceUpdatedAt).toBeInstanceOf(Date);
  });

  it("keeps a reported zero and never uses estimates", () => {
    const food = mapOffProduct(nutella)!;
    expect(food.nutrients.fiber).toBe(0);
    // vitamin C is only in nutriments_estimated: unknown, not invented.
    expect(food.nutrients.micros.vitaminC).toBeUndefined();
  });

  it("maps a drink given per 100 ml, with its serving", () => {
    const food = mapOffProduct(cola)!;
    expect(food).toMatchObject({ basis: "ml", servingSize: 100 });
    expect(food.nutrients).toMatchObject({ kcal: 45, fat: 0, sugars: 11.2 });
  });

  it("leaves missing values null", () => {
    const food = mapOffProduct({ code: "12345678", product_name: "Bread", nutriments: { "energy-kcal_100g": 250 } })!;
    expect(food.nutrients).toMatchObject({ kcal: 250, protein: null, carbs: null, fat: null, salt: null });
    expect(food.brand).toBeNull();
    expect(food.servingSize).toBeNull();
  });

  it("converts kJ when there is no kcal", () => {
    const food = mapOffProduct({ code: "12345678", product_name: "Oats", nutriments: { "energy-kj_100g": 1556, proteins_100g: "13.5" } })!;
    expect(food.nutrients.kcal).toBe(371.9);
    expect(food.nutrients.protein).toBe(13.5);
  });

  it("drops implausible values instead of storing them", () => {
    const food = mapOffProduct({ code: "12345678", product_name: "X", nutriments: { "energy-kcal_100g": 120, fat_100g: 250, proteins_100g: -3 } })!;
    expect(food.nutrients).toMatchObject({ kcal: 120, fat: null, protein: null });
  });

  it("keeps the name in every language, the product's own first", () => {
    const food = mapOffProduct({ code: "12345678", lc: "fr", product_name: "Lait", product_name_en: "Milk", product_name_pl: "Mleko", product_name_en_imported: "x", nutriments: { fat_100g: 3.6 } })!;
    expect(food.name).toBe("Lait");
    expect(food.lang).toBe("fr");
    expect(food.names).toEqual([
      { lang: "fr", name: "Lait" },
      { lang: "en", name: "Milk" },
      { lang: "pl", name: "Mleko" },
    ]);
    expect(nameFor(food.names, "pl", food.lang)?.name).toBe("Mleko");
    // No German name: the product's own, never a translation.
    expect(nameFor(food.names, "de", food.lang)?.name).toBe("Lait");
  });

  it("ignores a serving in another unit than the basis", () => {
    const food = mapOffProduct({ code: "12345678", product_name: "Juice", nutrition_data_per: "100ml", serving_quantity: 30, serving_quantity_unit: "g", nutriments: { "energy-kcal_100g": 45 } })!;
    expect(food.servingSize).toBeNull();
  });

  it("rejects products that can't be logged", () => {
    expect(mapOffProduct(null)).toBeNull();
    expect(mapOffProduct({ code: "abc", product_name: "X", nutriments: { fat_100g: 1 } })).toBeNull();
    expect(mapOffProduct({ code: "12345678", nutriments: { fat_100g: 1 } })).toBeNull();
    expect(mapOffProduct({ code: "12345678", product_name: "Water", nutriments: {} })).toBeNull();
  });
});

describe("mapOffProduct, export format", () => {
  it("reads the values given on the packaging, not the estimates", () => {
    const food = mapOffProduct(exported)!;
    expect(food).toMatchObject({ barcode: "0073731001233", name: "Carb Balance Burrito Tortillas", lang: "en", basis: "g", servingSize: 71, sourceRevision: exported.rev });
    expect(food.nutrients).toMatchObject({ kcal: 110, protein: 10, carbs: 32, fat: 6, fiber: 28, sugars: 0, saturatedFat: 2, sodium: 0.55, salt: 1.375 });
    expect(food.nutrients.micros).toMatchObject({ calcium: 0.114, potassium: 0.024, transFat: 0, cholesterol: 0 });
    expect(food.nutrientCount).toBe(9);
    expect(food.names.map((n) => n.lang)).toEqual(["en", "da", "es", "zh"]);
    // "en:Flour tortillas" isn't a taxonomy tag (those are lowercase, hyphenated): nothing to match it with.
    expect(food.categories).toEqual([]);
    expect(food.allergens).toEqual(["en:gluten", "en:soybeans"]);
  });

  it("builds the front picture's URL", () => {
    const food = mapOffProduct(exported)!;
    expect(food.imageUrl).toBe(`https://images.openfoodfacts.org/images/products/007/373/100/1233/front_en.${exported.images.selected.front.en.rev}.200.jpg`);
    expect(imageFolder("12345678")).toBe("12345678");
  });

  it("converts units and leaves estimates and prepared values out", () => {
    const set = (nutrients: object, extra: object = {}) => ({ code: "12345678", product_name: "X", nutrition: { aggregated_set: { per: "100ml", preparation: "as_sold", nutrients, ...extra } } });
    const food = mapOffProduct(set({ "energy-kj": { value: 418.4, unit: "kJ", source: "packaging" }, calcium: { value: 120, unit: "mg", source: "packaging" }, proteins: { value: 3, unit: "g", source: "estimate" }, fat: { value: 1.5, unit: "g", source: "manufacturer" } }))!;
    expect(food.basis).toBe("ml");
    expect(food.nutrients).toMatchObject({ kcal: 100, protein: null, fat: 1.5 });
    expect(food.nutrients.micros.calcium).toBeCloseTo(0.12);
    expect(mapOffProduct(set({ fat: { value: 1, unit: "g", source: "packaging" } }, { preparation: "prepared" }))).toBeNull();
  });

  it("marks obsolete products and skips other product types", () => {
    expect(mapOffProduct({ ...exported, obsolete: "on" })?.obsolete).toBe(true);
    expect(mapOffProduct({ ...exported, obsolete: "" })?.obsolete).toBe(false);
    expect(mapOffProduct({ ...exported, product_type: "beauty" })).toBeNull();
  });
});
