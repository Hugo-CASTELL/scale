import type { Basis, MacroTotals, NutrientProfile, PortionUnit } from "../foods/nutrients";

/** A diary line as sent to the client. */
export interface EntryDTO extends MacroTotals {
  id: string;
  kind: "food" | "quick";
  /** Local day, YYYY-MM-DD. */
  day: string;
  /** Local minute of the day, 0-1439. */
  minute: number;
  foodId: string | null;
  name: string | null;
  brand: string | null;
  imageUrl: string | null;
  basis: Basis | null;
  quantity: number | null;
  unit: PortionUnit | null;
  /** The quantity in g/ml. */
  amount: number | null;
  servingSize: number | null;
  /** The food's values per 100 at log time (food entries). */
  per100: NutrientProfile | null;
  /** Shown while an optimistic change is on its way to the server. */
  pending?: boolean;
}
