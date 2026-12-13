import "server-only";
import { prisma } from "@/lib/db";
import type { Food } from "@/lib/generated/prisma/client";
import { normalizeSearch } from "./normalize";
import { hydrateProfile } from "./nutrients";
import { BARCODE, type FoodDraft } from "./off";
import { getOffProduct } from "./openfoodfacts";
import { SEARCH_LIMIT, searchFoodIds } from "./search";
import { storeDrafts } from "./store";
import type { FoodDTO, FoodLookupResponse } from "./types";

/**
 * The food catalogue. It is shared (foods aren't owned by anyone) and filled from Open Food Facts
 * by the bulk import and the daily synchronization (lib/foods/sync); a product missing from it is
 * imported the moment someone scans or picks it, keyed by barcode so it never is twice. Searches
 * read only this catalogue: they never wait for Open Food Facts.
 */

type FoodWithNames = Food & { names?: { lang: string; name: string }[] };

/** The names to load with a food: the reader's language (its own is `name`). */
const namesIn = (locale: string) => ({ names: { where: { lang: locale }, select: { lang: true, name: true } } });

export function toFoodDTO(row: FoodWithNames, locale?: string): FoodDTO {
  const nutrients = hydrateProfile({ ...row, micros: row.micros });
  const localized = locale ? row.names?.find((n) => n.lang === locale)?.name : undefined;
  return {
    id: row.id,
    name: localized ?? row.name,
    brand: row.brand,
    barcode: row.barcode,
    imageUrl: row.imageUrl,
    basis: row.basis === "ml" ? "ml" : "g",
    servingSize: row.servingSize,
    servingLabel: row.servingLabel,
    nutrients,
    source: row.source === "user" ? "user" : "off",
    sourceUrl: row.sourceUrl,
  };
}

/** Recent searches, by locale and normalized query: the oldest goes first when full. */
const searchCache = new Map<string, { at: number; foods: FoodDTO[] }>();
const SEARCH_TTL_MS = 5 * 60 * 1000;
const SEARCH_CACHE_SIZE = 500;

/** Products alike enough to be one in a list: same name, brand and energy. */
const sameProduct = (f: FoodDTO) => `${normalizeSearch(f.name)}|${normalizeSearch(f.brand ?? "")}|${f.nutrients.kcal ?? ""}`;

/**
 * Our own foods matching a query (or its barcode), most relevant first, at most ten, in any
 * language (named in the reader's when the source translated it). See lib/foods/search.ts.
 */
export async function searchFoods(query: string, locale: string): Promise<FoodDTO[]> {
  const q = query.trim();
  if (BARCODE.test(q)) {
    const row = await prisma.food.findUnique({ where: { barcode: q }, include: namesIn(locale) });
    return row && !row.retiredAt ? [toFoodDTO(row, locale)] : [];
  }
  const key = `${locale}\u0000${normalizeSearch(q)}`;
  const hit = searchCache.get(key);
  if (hit && Date.now() - hit.at < SEARCH_TTL_MS) return hit.foods;

  // A few more than shown, for the duplicates dropped below.
  const hits = await searchFoodIds(q, locale, SEARCH_LIMIT + 5);
  const rows = await prisma.food.findMany({ where: { id: { in: hits.map((h) => h.id) } }, include: namesIn(locale) });
  const byId = new Map(rows.map((r) => [r.id, r]));
  const seen = new Set<string>();
  const foods: FoodDTO[] = [];
  for (const { id } of hits) {
    const row = byId.get(id);
    if (!row) continue;
    const food = toFoodDTO(row, locale);
    const twin = sameProduct(food);
    if (seen.has(twin)) continue;
    seen.add(twin);
    foods.push(food);
    if (foods.length === SEARCH_LIMIT) break;
  }
  searchCache.delete(key);
  searchCache.set(key, { at: Date.now(), foods });
  if (searchCache.size > SEARCH_CACHE_SIZE) searchCache.delete(searchCache.keys().next().value!);
  return foods;
}

export async function getFood(id: string, locale?: string): Promise<FoodDTO | null> {
  const row = await prisma.food.findUnique({ where: { id }, include: namesIn(locale ?? "") });
  return row && toFoodDTO(row, locale);
}

/**
 * Stores a product looked up on Open Food Facts (scanned, typed or picked), searchable at once, or
 * refreshes the stored one if the source changed it since. Past diary entries keep their snapshot.
 */
export async function importOffFood(draft: FoodDraft, locale?: string): Promise<FoodDTO> {
  const { ids } = await prisma.$transaction((tx) => storeDrafts(tx, [draft], { runId: null, pending: false }));
  const id = ids.get(draft.barcode);
  const row = id ? await prisma.food.findUnique({ where: { id }, include: namesIn(locale ?? "") }) : null;
  if (!row) throw new Error(`Food ${draft.barcode} wasn't stored.`);
  return toFoodDTO(row, locale);
}

/** A food by barcode: ours if we have it, else looked up on Open Food Facts and imported. */
export async function getFoodByBarcode(barcode: string, locale: string): Promise<FoodLookupResponse> {
  if (!BARCODE.test(barcode)) return { ok: false, error: "invalid" };
  const row = await prisma.food.findUnique({ where: { barcode }, include: namesIn(locale) });
  if (row) {
    // Wanted before its import finished: no reason to keep it hidden.
    if (row.pendingRunId) await prisma.food.update({ where: { id: row.id }, data: { pendingRunId: null } });
    return { ok: true, food: toFoodDTO(row, locale) };
  }
  const off = await getOffProduct(barcode);
  if (!off.ok) return { ok: false, error: off.error };
  if (!off.food) return { ok: false, error: "not_found" };
  return { ok: true, food: await importOffFood(off.food, locale) };
}

/** The foods a user logged lately, newest first, once each. */
export async function getRecentFoods(userId: string, locale: string, limit = SEARCH_LIMIT): Promise<FoodDTO[]> {
  const rows = await prisma.foodEntry.findMany({
    where: { userId, kind: "food", foodId: { not: null } },
    orderBy: { createdAt: "desc" },
    distinct: ["foodId"],
    take: limit,
    select: { food: { include: namesIn(locale) } },
  });
  return rows.flatMap((r) => (r.food ? [toFoodDTO(r.food, locale)] : []));
}
