import { NextResponse, type NextRequest } from "next/server";
import { hasLocale } from "next-intl";
import { routing } from "@/i18n/routing";
import { getSession } from "@/lib/auth/dal";
import { searchFoods } from "@/lib/foods/data";
import { SEARCH_LIMIT } from "@/lib/foods/search";
import { BARCODE, nameFor } from "@/lib/foods/off";
import { searchOff } from "@/lib/foods/openfoodfacts";
import type { ExternalHit, FoodSearchResponse } from "@/lib/foods/types";

const MIN_EXTERNAL_QUERY = 3;
const MAX_QUERY = 100;

/**
 * Food search for the diary (a Route Handler rather than a Server Action, which would queue
 * keystrokes one after another). `scope=internal`, as you type: our own catalogue, at most ten
 * results, in every language. `scope=external`: Open Food Facts' own search, only when the user
 * asks for it (it is slow and rate limited); its hits aren't imported until one is picked.
 */
export async function GET(request: NextRequest) {
  if (!(await getSession())) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  const params = request.nextUrl.searchParams;
  const q = (params.get("q") ?? "").trim().slice(0, MAX_QUERY);
  const localeParam = params.get("locale");
  const locale = hasLocale(routing.locales, localeParam) ? localeParam : routing.defaultLocale;
  const response: FoodSearchResponse = { internal: [], external: [], externalStatus: "skipped" };

  if (params.get("scope") === "external") {
    if (q.length >= MIN_EXTERNAL_QUERY && !BARCODE.test(q)) {
      const off = await searchOff(q, locale);
      response.externalStatus = off.ok ? "ok" : off.error;
      if (off.ok) {
        response.external = off.foods.slice(0, SEARCH_LIMIT).map(
          (f): ExternalHit => ({
            barcode: f.barcode,
            name: nameFor(f.names, locale, f.lang)?.name ?? f.name,
            brand: f.brand,
            imageUrl: f.imageUrl,
            basis: f.basis,
            kcal: f.nutrients.kcal,
            protein: f.nutrients.protein,
            carbs: f.nutrients.carbs,
            fat: f.nutrients.fat,
          }),
        );
      }
    }
  } else if (q) {
    response.internal = await searchFoods(q, locale);
  }
  return NextResponse.json(response, { headers: { "Cache-Control": "private, no-store" } });
}
