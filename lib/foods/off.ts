import { CORE_NUTRIENTS, emptyProfile, MICRO_KEYS, MICRO_NUTRIENTS, type Basis, type CoreNutrient, type NutrientProfile } from "./nutrients";

/**
 * Reads Open Food Facts products into our own shape. Only values the product reports are kept
 * (never OFF's estimates from ingredients): a missing value stays null. Pure, so it is tested
 * against real API responses.
 */

/** The product fields a search asks the API for (a lookup by barcode takes the whole product). */
export const OFF_SEARCH_FIELDS = [
  "code",
  "lc",
  "product_name",
  "product_name_en",
  "product_name_fr",
  "product_name_pl",
  "brands",
  "image_front_small_url",
  "nutriments",
  "nutrition_data_per",
  "product_quantity_unit",
  "serving_quantity_unit",
  "last_modified_t",
] as const;

/** A name the source gives the product in one language. */
export interface FoodNameDraft {
  /** ISO 639-1 code, or "xx" when the source doesn't say. */
  lang: string;
  name: string;
}

/** A food ready to be stored, before it has an id. */
export interface FoodDraft {
  /** The name in the product's own language. */
  name: string;
  /** The product's own language (`lc`), when known. */
  lang: string | null;
  /** Every name the source has, one per language, the product's own included. */
  names: FoodNameDraft[];
  brand: string | null;
  barcode: string;
  imageUrl: string | null;
  basis: Basis;
  servingSize: number | null;
  servingLabel: string | null;
  packageLabel: string | null;
  nutrients: NutrientProfile;
  /** How many of the main values the source gives. */
  nutrientCount: number;
  /** Ingredients as printed, by language. */
  ingredients: Record<string, string> | null;
  categories: string[];
  allergens: string[];
  nutriscore: string | null;
  novaGroup: number | null;
  popularity: number;
  completeness: number | null;
  source: "off";
  sourceId: string;
  sourceUrl: string;
  sourceUpdatedAt: Date | null;
  sourceRevision: number | null;
  /** The source marks it obsolete (no longer sold): kept for history, not offered. */
  obsolete: boolean;
}

/** Languages whose ingredient lists are kept besides the product's own: the app's. */
export const INGREDIENT_LANGS: readonly string[] = ["en", "fr", "pl"];

/** OFF keys of the core values; energy is handled apart (kcal, or kJ converted). */
const CORE_OFF_KEYS: Record<Exclude<CoreNutrient, "kcal">, string> = {
  protein: "proteins",
  carbs: "carbohydrates",
  fat: "fat",
  fiber: "fiber",
  sugars: "sugars",
  saturatedFat: "saturated-fat",
  sodium: "sodium",
  salt: "salt",
};

const KJ_PER_KCAL = 4.184;

/** A barcode as products carry them: EAN-8, UPC-A (12), EAN-13 or GTIN-14. */
export const BARCODE = /^(\d{8}|\d{12,14})$/;

type Raw = Record<string, unknown>;

/** A finite, non-negative number (OFF sends numbers, sometimes as strings), within `max`. */
function num(value: unknown, max: number): number | null {
  const n = typeof value === "number" ? value : typeof value === "string" && value.trim() !== "" ? Number(value) : NaN;
  return Number.isFinite(n) && n >= 0 && n <= max ? n : null;
}

function text(value: unknown, maxLength = 200): string | null {
  if (typeof value !== "string") return null;
  const s = value.replace(/\s+/g, " ").trim();
  return s ? s.slice(0, maxLength) : null;
}

/** Bounds of a plausible value per 100: nothing but energy can exceed 100 g, and energy can't exceed pure fat's. */
const MAX_KCAL = 1000;
const MAX_KJ = 4200;
const MAX_GRAMS = 100;

/** Energy in kcal from what is given: kcal, else kJ converted. */
function energy(kcal: number | null, kj: number | null): number | null {
  return kcal ?? (kj === null ? null : Math.round((kj / KJ_PER_KCAL) * 10) / 10);
}

/** Values per 100 from the legacy `nutriments` object (the API's): `<key>_100g`, in grams. */
function readLegacyNutrients(nutriments: Raw): NutrientProfile {
  const out = emptyProfile();
  const kj = num(nutriments["energy-kj_100g"], MAX_KJ) ?? (nutriments["energy_unit"] === "kJ" ? num(nutriments["energy_100g"], MAX_KJ) : null);
  out.kcal = energy(num(nutriments["energy-kcal_100g"], MAX_KCAL), kj);
  for (const key of CORE_NUTRIENTS) {
    if (key === "kcal") continue;
    out[key] = num(nutriments[`${CORE_OFF_KEYS[key]}_100g`], MAX_GRAMS);
  }
  for (const key of MICRO_KEYS) {
    const v = num(nutriments[`${MICRO_NUTRIENTS[key].off}_100g`], MAX_GRAMS);
    if (v !== null) out.micros[key] = v;
  }
  return out;
}

const GRAMS_PER_UNIT: Record<string, number> = { g: 1, mg: 1e-3, "µg": 1e-6, mcg: 1e-6 };

/**
 * Values per 100 from the current product format (`nutrition.aggregated_set`, in the exports since
 * 2026): each value says its unit and where it comes from. Values OFF estimated (from ingredients)
 * are left out, like the legacy `nutriments_estimated`; so are values for the product as prepared.
 */
function readAggregatedNutrients(set: Raw): { basis: Basis; nutrients: NutrientProfile } | null {
  const per = set.per;
  if (per !== "100g" && per !== "100ml") return null;
  if (set.preparation !== undefined && set.preparation !== "as_sold") return null;
  const values = set.nutrients && typeof set.nutrients === "object" ? (set.nutrients as Record<string, unknown>) : {};
  const read = (offKey: string, max: number, unit?: string): number | null => {
    const v = values[offKey];
    if (!v || typeof v !== "object") return null;
    const { value, unit: given, source } = v as Raw;
    if (source === "estimate") return null;
    if (unit !== undefined) return given === unit ? num(value, max) : null;
    const factor = typeof given === "string" ? GRAMS_PER_UNIT[given] : undefined;
    const n = factor === undefined ? null : num(value, max / factor);
    return n === null ? null : n * factor!;
  };
  const out = emptyProfile();
  out.kcal = energy(read("energy-kcal", MAX_KCAL, "kcal"), read("energy-kj", MAX_KJ, "kJ") ?? read("energy", MAX_KJ, "kJ"));
  for (const key of CORE_NUTRIENTS) {
    if (key !== "kcal") out[key] = read(CORE_OFF_KEYS[key], MAX_GRAMS);
  }
  for (const key of MICRO_KEYS) {
    const v = read(MICRO_NUTRIENTS[key].off, MAX_GRAMS);
    if (v !== null) out.micros[key] = v;
  }
  return { basis: per === "100ml" ? "ml" : "g", nutrients: out };
}

function readBasis(raw: Raw): Basis {
  if (raw.nutrition_data_per === "100ml") return "ml";
  if (raw.nutrition_data_per === "100g") return "g";
  return raw.product_quantity_unit === "ml" || raw.serving_quantity_unit === "ml" ? "ml" : "g";
}

/** The product's values, from whichever format it comes in (the current one first). */
function readNutrition(p: Raw): { basis: Basis; nutrients: NutrientProfile } {
  const nutrition = p.nutrition && typeof p.nutrition === "object" ? (p.nutrition as Raw) : null;
  const set = nutrition?.aggregated_set;
  if (set && typeof set === "object") {
    const read = readAggregatedNutrients(set as Raw);
    if (read && hasUsableNutrients(read.nutrients)) return read;
  }
  const legacy = p.nutriments && typeof p.nutriments === "object" ? (p.nutriments as Raw) : {};
  return { basis: readBasis(p), nutrients: readLegacyNutrients(legacy) };
}

/** Whether the food has anything to log: energy or at least one macro. */
export function hasUsableNutrients(n: NutrientProfile): boolean {
  return n.kcal !== null || n.protein !== null || n.carbs !== null || n.fat !== null;
}

const LANG = /^[a-z]{2}$/;

/** Every name the product has, by language (`product_name_<lang>`), its own language's first. */
export function readNames(p: Raw): { name: string; lang: string | null; names: FoodNameDraft[] } | null {
  const lc = typeof p.lc === "string" && LANG.test(p.lc) ? p.lc : null;
  const byLang = new Map<string, string>();
  for (const [key, value] of Object.entries(p)) {
    if (!key.startsWith("product_name_")) continue;
    const lang = key.slice("product_name_".length);
    const name = text(value);
    if (LANG.test(lang) && name) byLang.set(lang, name);
  }
  // `product_name` is the name in the product's own language.
  const main = text(p.product_name) ?? (lc ? byLang.get(lc) : undefined) ?? byLang.get("en") ?? byLang.values().next().value ?? text(p.generic_name);
  if (!main) return null;
  const mainLang = lc ?? [...byLang].find(([, n]) => n === main)?.[0] ?? "xx";
  if (!byLang.has(mainLang)) byLang.set(mainLang, main);
  const names = [...byLang].map(([lang, name]) => ({ lang, name }));
  names.sort((a, b) => Number(b.lang === mainLang) - Number(a.lang === mainLang));
  return { name: main, lang: lc ?? (mainLang === "xx" ? null : mainLang), names };
}

/** Ingredient lists in the product's own language and the app's. */
function readIngredients(p: Raw, lc: string | null): Record<string, string> | null {
  const out: Record<string, string> = {};
  for (const lang of new Set([...(lc ? [lc] : []), ...INGREDIENT_LANGS])) {
    const value = text(p[`ingredients_text_${lang}`], 2000) ?? (lang === lc ? text(p.ingredients_text, 2000) : null);
    if (value) out[lang] = value;
  }
  return Object.keys(out).length > 0 ? out : null;
}

const TAG = /^[a-z]{2}:[a-z0-9-]{1,100}$/;

function tags(value: unknown, max = 80): string[] {
  return Array.isArray(value) ? value.filter((t): t is string => typeof t === "string" && TAG.test(t)).slice(0, max) : [];
}

/** The folder of a product's images: the code split as 301/762/042/2003 (short codes stay whole). */
export function imageFolder(code: string): string {
  return code.length <= 8 ? code : code.replace(/^(\d{3})(\d{3})(\d{3})(\d+)$/, "$1/$2/$3/$4");
}

const IMAGE_HOST = "https://images.openfoodfacts.org/";

/** The small front picture: given as a URL by the API, built from `images` in the exports. */
function readImage(p: Raw, code: string, lc: string | null): string | null {
  const given = text(p.image_front_small_url, 500) ?? text(p.image_front_url, 500);
  if (given) return given.startsWith(IMAGE_HOST) ? given : null;
  const images = p.images && typeof p.images === "object" ? (p.images as Raw) : null;
  const front = images?.selected && typeof images.selected === "object" ? (images.selected as Raw).front : undefined;
  if (!front || typeof front !== "object") return null;
  const byLang = front as Record<string, unknown>;
  const lang = [lc, "en", ...Object.keys(byLang)].find((l): l is string => !!l && LANG.test(l) && !!byLang[l]);
  const rev = lang ? num((byLang[lang] as Raw).rev, Number.MAX_SAFE_INTEGER) : null;
  return lang && rev !== null ? `${IMAGE_HOST}images/products/${imageFolder(code)}/front_${lang}.${rev}.200.jpg` : null;
}

/**
 * Maps a product, from the API or an export, or returns null when it can't be logged (no barcode,
 * no name, or no energy and no macros). Names are kept in every language the source has.
 */
export function mapOffProduct(raw: unknown): FoodDraft | null {
  if (!raw || typeof raw !== "object") return null;
  const p = raw as Raw;
  const code = typeof p.code === "string" ? p.code.trim() : "";
  if (!BARCODE.test(code)) return null;
  if (p.product_type !== undefined && p.product_type !== "food") return null;
  const named = readNames(p);
  if (!named) return null;
  const { basis, nutrients } = readNutrition(p);
  if (!hasUsableNutrients(nutrients)) return null;

  // A serving's size counts only in the basis unit (a "30 g" serving of a drink given per 100 ml can't be scaled).
  const servingUnit = p.serving_quantity_unit;
  const servingSize = servingUnit === undefined || servingUnit === basis ? num(p.serving_quantity, 5000) : null;
  const updated = num(p.last_modified_t, Number.MAX_SAFE_INTEGER);
  const nova = num(p.nova_group, 4);
  const grade = typeof p.nutriscore_grade === "string" && /^[a-e]$/.test(p.nutriscore_grade) ? p.nutriscore_grade : null;
  const completeness = num(p.completeness, 1);
  const revision = num(p.rev, 2 ** 31 - 1);

  return {
    name: named.name,
    lang: named.lang,
    names: named.names,
    brand: text(typeof p.brands === "string" ? p.brands.split(",")[0] : null, 120),
    barcode: code,
    imageUrl: readImage(p, code, named.lang),
    basis,
    servingSize: servingSize && servingSize > 0 ? servingSize : null,
    servingLabel: text(p.serving_size, 80),
    packageLabel: text(p.quantity, 80),
    nutrients,
    nutrientCount: CORE_NUTRIENTS.filter((k) => nutrients[k] !== null).length,
    ingredients: readIngredients(p, named.lang),
    categories: tags(p.categories_tags),
    allergens: tags(p.allergens_tags, 30),
    nutriscore: grade,
    novaGroup: nova !== null && Number.isInteger(nova) && nova >= 1 ? nova : null,
    popularity: Math.min(Math.trunc(num(p.unique_scans_n, Number.MAX_SAFE_INTEGER) ?? 0), 2 ** 31 - 1),
    completeness: completeness === null ? null : Math.round(completeness * 1000) / 1000,
    source: "off",
    sourceId: code,
    sourceUrl: `https://world.openfoodfacts.org/product/${code}`,
    sourceUpdatedAt: updated ? new Date(updated * 1000) : null,
    sourceRevision: revision !== null && Number.isInteger(revision) ? revision : null,
    obsolete: p.obsolete === true || p.obsolete === "on" || p.obsolete === 1 || p.obsolete === "1",
  };
}

/** A food's name in a reader's language, else in its own, else any it has. */
export function nameFor<T extends { lang: string }>(names: readonly T[], locale: string, ownLang: string | null): T | undefined {
  return names.find((n) => n.lang === locale) ?? names.find((n) => n.lang === ownLang) ?? names.find((n) => n.lang === "en") ?? names[0];
}
