import "server-only";
import { mapOffProduct, OFF_SEARCH_FIELDS, type FoodDraft } from "./off";

/**
 * Open Food Facts API client (https://openfoodfacts.github.io/openfoodfacts-server/api/), for what
 * the catalogue doesn't have yet: one product by barcode, and a search the user asks for when ours
 * finds nothing suitable (never as they type). Read-only, no account. The API asks clients to
 * identify themselves: OFF_USER_AGENT names the app, never a user. Its full-text search is rate
 * limited (about 10 requests a minute per IP), so searches are cached for a while.
 */

const BASE = "https://world.openfoodfacts.org";
const TIMEOUT_MS = 6000;
const SEARCH_TTL_MS = 15 * 60 * 1000;
const SEARCH_CACHE_SIZE = 300;

export type OffSearchResult = { ok: true; foods: FoodDraft[] } | { ok: false; error: "rate_limited" | "unavailable" };

const headers = () => ({ "User-Agent": process.env.OFF_USER_AGENT || "Scale/1.0 (food diary)", Accept: "application/json" });

/** Recent searches, by locale and normalized query: the oldest entry goes first when full. */
const searchCache = new Map<string, { at: number; foods: FoodDraft[] }>();

export async function searchOff(query: string, locale: string): Promise<OffSearchResult> {
  const key = `${locale}:${query.toLowerCase()}`;
  const hit = searchCache.get(key);
  if (hit && Date.now() - hit.at < SEARCH_TTL_MS) return { ok: true, foods: hit.foods };

  const url = new URL("/cgi/search.pl", BASE);
  url.search = new URLSearchParams({
    search_terms: query,
    search_simple: "1",
    action: "process",
    json: "1",
    page_size: "24",
    lc: locale,
    fields: OFF_SEARCH_FIELDS.join(","),
  }).toString();
  try {
    const res = await fetch(url, { headers: headers(), signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (res.status === 429) return { ok: false, error: "rate_limited" };
    if (!res.ok) return { ok: false, error: "unavailable" };
    const body = (await res.json()) as { products?: unknown[] };
    const foods = (body.products ?? []).map((p) => mapOffProduct(p)).filter((f): f is FoodDraft => f !== null);
    searchCache.delete(key);
    searchCache.set(key, { at: Date.now(), foods });
    if (searchCache.size > SEARCH_CACHE_SIZE) searchCache.delete(searchCache.keys().next().value!);
    return { ok: true, foods };
  } catch {
    return { ok: false, error: "unavailable" };
  }
}

export type OffProductResult = { ok: true; food: FoodDraft | null } | { ok: false; error: "rate_limited" | "unavailable" };

/**
 * One product by barcode, whole (names in every language, categories, ingredients); `food` is
 * null when OFF doesn't know it or it has nothing to log.
 */
export async function getOffProduct(barcode: string): Promise<OffProductResult> {
  const url = new URL(`/api/v2/product/${encodeURIComponent(barcode)}.json`, BASE);
  try {
    const res = await fetch(url, { headers: headers(), signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (res.status === 404) return { ok: true, food: null };
    if (res.status === 429) return { ok: false, error: "rate_limited" };
    if (!res.ok) return { ok: false, error: "unavailable" };
    const body = (await res.json()) as { status?: number; product?: unknown };
    if (body.status !== 1 || !body.product) return { ok: true, food: null };
    return { ok: true, food: mapOffProduct({ code: barcode, ...(body.product as object) }) };
  } catch {
    return { ok: false, error: "unavailable" };
  }
}
