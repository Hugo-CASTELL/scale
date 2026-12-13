"use server";

import { refresh, revalidatePath } from "next/cache";
import { getLocale } from "next-intl/server";
import { getCurrentUser } from "@/lib/auth/dal";
import { getFood } from "@/lib/foods/data";
import { portionUnits, resolveAmount, scaleProfile, type Basis, type NutrientProfile } from "@/lib/foods/nutrients";
import { addEntry, deleteEntry, getEntry, updateEntry, type EntryValues } from "./data";
import { isUuid, parsePortion, parseQuickInput, parseWhen, type QuickError, type WhenError } from "./input";
import type { EntryDTO } from "./types";

/**
 * The diary's writes. Inputs come from the client and are all checked again here; nutrient values
 * never do: they are computed from the food in our catalogue (or the entry's own snapshot).
 */

export type EntryError = "unauthenticated" | "limit" | "not_found" | "quantity" | WhenError | QuickError;
export type EntryResult = { ok: true; entry: EntryDTO } | { ok: false; error: EntryError };
export type DeleteEntryResult = { ok: true } | { ok: false; error: "unauthenticated" | "not_found" };

export interface WhenInput {
  date: unknown;
  time: unknown;
}
export interface PortionInput {
  quantity: unknown;
  unit: unknown;
}
export interface QuickInput {
  kcal: unknown;
  protein: unknown;
  carbs: unknown;
  fat: unknown;
}

/** What a food entry is scaled from: a food of the catalogue, or an entry's snapshot of one. */
interface FoodSource {
  foodId: string | null;
  name: string | null;
  brand: string | null;
  imageUrl: string | null;
  basis: Basis;
  servingSize: number | null;
  per100: NutrientProfile;
}

function foodValues(source: FoodSource, input: PortionInput): EntryValues | "quantity" {
  const portion = parsePortion(input);
  if (!portion.ok || !portionUnits(source.basis, source.servingSize).includes(portion.unit)) return "quantity";
  const amount = resolveAmount(portion.quantity, portion.unit, source.servingSize);
  if (amount === null) return "quantity";
  const scaled = scaleProfile(source.per100, amount);
  return {
    kind: "food",
    ...source,
    quantity: portion.quantity,
    unit: portion.unit,
    amount,
    kcal: scaled.kcal,
    protein: scaled.protein,
    carbs: scaled.carbs,
    fat: scaled.fat,
  };
}

function quickValues(input: QuickInput): EntryValues | QuickError {
  const parsed = parseQuickInput(input);
  return parsed.ok ? { kind: "quick", ...parsed.totals } : parsed.error;
}

/** Values of an existing entry with the changes asked for: a new portion, or new quick totals. */
function editedValues(entry: EntryDTO, input: Partial<PortionInput & QuickInput>): EntryValues | EntryError {
  if (entry.kind === "quick") return quickValues(input as QuickInput);
  if (!entry.per100 || !entry.basis) return "not_found";
  const { foodId, name, brand, imageUrl, servingSize } = entry;
  return foodValues({ foodId, name, brand, imageUrl, servingSize, basis: entry.basis, per100: entry.per100 }, input as PortionInput);
}

function done() {
  refresh();
  // The diary is reached from the food logger by navigation: drop any prefetched copy.
  revalidatePath("/[locale]/diary", "page");
}

/** Logs a food of the catalogue: a portion of it, at a day and time. */
export async function logFoodAction(input: WhenInput & PortionInput & { clientId: unknown; foodId: unknown }): Promise<EntryResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "unauthenticated" };
  if (!isUuid(input.clientId) || !isUuid(input.foodId)) return { ok: false, error: "not_found" };
  const when = parseWhen(input, new Date());
  if (!when.ok) return when;
  // The entry keeps the food's name in the user's language, as they saw it when picking it.
  const food = await getFood(input.foodId, await getLocale());
  if (!food) return { ok: false, error: "not_found" };
  const { name, brand, imageUrl, basis, servingSize } = food;
  const values = foodValues({ foodId: food.id, name, brand, imageUrl, basis, servingSize, per100: food.nutrients }, input);
  if (typeof values === "string") return { ok: false, error: values };
  const result = await addEntry(user.id, input.clientId, when, values);
  if (!result.ok) return result;
  done();
  return { ok: true, entry: result.entry };
}

/** Logs calories and/or macros without a food. */
export async function quickLogAction(input: WhenInput & QuickInput & { clientId: unknown }): Promise<EntryResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "unauthenticated" };
  if (!isUuid(input.clientId)) return { ok: false, error: "not_found" };
  const when = parseWhen(input, new Date());
  if (!when.ok) return when;
  const values = quickValues(input);
  if (typeof values === "string") return { ok: false, error: values };
  const result = await addEntry(user.id, input.clientId, when, values);
  if (!result.ok) return result;
  done();
  return { ok: true, entry: result.entry };
}

/** Changes an entry's time, and its portion (food) or totals (quick), from its own snapshot. */
export async function updateEntryAction(input: WhenInput & Partial<PortionInput & QuickInput> & { id: unknown }): Promise<EntryResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "unauthenticated" };
  const entry = isUuid(input.id) ? await getEntry(user.id, input.id) : null;
  if (!entry) return { ok: false, error: "not_found" };
  const when = parseWhen(input, new Date());
  if (!when.ok) return when;
  const values = editedValues(entry, input);
  if (typeof values === "string") return { ok: false, error: values };
  const updated = await updateEntry(user.id, entry.id, when, values);
  done();
  return updated ? { ok: true, entry: updated } : { ok: false, error: "not_found" };
}

/** Adds a copy of an entry, with the time and portion (or totals) given. */
export async function duplicateEntryAction(input: WhenInput & Partial<PortionInput & QuickInput> & { id: unknown; clientId: unknown }): Promise<EntryResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "unauthenticated" };
  if (!isUuid(input.clientId)) return { ok: false, error: "not_found" };
  const entry = isUuid(input.id) ? await getEntry(user.id, input.id) : null;
  if (!entry) return { ok: false, error: "not_found" };
  const when = parseWhen(input, new Date());
  if (!when.ok) return when;
  const values = editedValues(entry, input);
  if (typeof values === "string") return { ok: false, error: values };
  const result = await addEntry(user.id, input.clientId, when, values);
  if (!result.ok) return result;
  done();
  return { ok: true, entry: result.entry };
}

export async function deleteEntryAction(id: unknown): Promise<DeleteEntryResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "unauthenticated" };
  const deleted = isUuid(id) && (await deleteEntry(user.id, id));
  done(); // Even when not found: probably deleted from another tab, show the day as it is.
  return deleted ? { ok: true } : { ok: false, error: "not_found" };
}
