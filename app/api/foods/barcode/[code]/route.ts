import { NextResponse, type NextRequest } from "next/server";
import { hasLocale } from "next-intl";
import { routing } from "@/i18n/routing";
import { getSession } from "@/lib/auth/dal";
import { getFoodByBarcode } from "@/lib/foods/data";
import type { FoodLookupResponse } from "@/lib/foods/types";

const STATUS: Record<Exclude<FoodLookupResponse, { ok: true }>["error"], number> = {
  unauthenticated: 401,
  invalid: 400,
  not_found: 404,
  rate_limited: 429,
  unavailable: 502,
};

/**
 * A food by barcode (scanned, typed, or an Open Food Facts search hit being picked): ours, or
 * imported from Open Food Facts into our catalogue before it is returned.
 */
export async function GET(request: NextRequest, { params }: RouteContext<"/api/foods/barcode/[code]">) {
  let result: FoodLookupResponse;
  if (!(await getSession())) {
    result = { ok: false, error: "unauthenticated" };
  } else {
    const { code } = await params;
    const localeParam = request.nextUrl.searchParams.get("locale");
    result = await getFoodByBarcode(code, hasLocale(routing.locales, localeParam) ? localeParam : routing.defaultLocale);
  }
  return NextResponse.json(result, { status: result.ok ? 200 : STATUS[result.error], headers: { "Cache-Control": "private, no-store" } });
}
