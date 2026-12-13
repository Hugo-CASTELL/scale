import type { Basis, NutrientProfile } from "./nutrients";

/** A food from our catalogue, as sent to the client. */
export interface FoodDTO {
  id: string;
  name: string;
  brand: string | null;
  barcode: string | null;
  imageUrl: string | null;
  basis: Basis;
  servingSize: number | null;
  servingLabel: string | null;
  /** Per 100 g/ml. */
  nutrients: NutrientProfile;
  source: "off" | "user";
  sourceUrl: string | null;
}

/** An Open Food Facts search hit, not imported yet: picking it imports it (by barcode) first. */
export interface ExternalHit {
  barcode: string;
  name: string;
  brand: string | null;
  imageUrl: string | null;
  basis: Basis;
  /** Per 100 g/ml, for the list. */
  kcal: number | null;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
}

export type ExternalStatus = "skipped" | "ok" | "rate_limited" | "unavailable";

export interface FoodSearchResponse {
  internal: FoodDTO[];
  external: ExternalHit[];
  /** Whether Open Food Facts was searched, and how that went. */
  externalStatus: ExternalStatus;
}

export type FoodLookupResponse = { ok: true; food: FoodDTO } | { ok: false; error: "unauthenticated" | "invalid" | "not_found" | "rate_limited" | "unavailable" };
