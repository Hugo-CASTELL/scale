import "server-only";
import { cache } from "react";
import { getCurrentUser } from "@/lib/auth/dal";
import { prisma } from "@/lib/db";
import { hydrateProfile, type MacroTotals, type NutrientProfile, type PortionUnit } from "@/lib/foods/nutrients";
import { Prisma, type FoodEntry } from "@/lib/generated/prisma/client";
import type { EntryDTO } from "./types";

/**
 * Data Access Layer for the food diary. Every query is scoped by the owner's id, which callers
 * get from the session (never from the client).
 */

/** About 90 entries a day for three years: plenty, and bounded. */
export const MAX_ENTRIES_PER_USER = 100_000;

const toDbDate = (day: string) => new Date(`${day}T00:00:00Z`);

const UNITS: readonly PortionUnit[] = ["g", "ml", "serving"];

export function toEntryDTO(row: FoodEntry): EntryDTO {
  return {
    id: row.id,
    kind: row.kind === "quick" ? "quick" : "food",
    day: row.day.toISOString().slice(0, 10),
    minute: row.minute,
    foodId: row.foodId,
    name: row.name,
    brand: row.brand,
    imageUrl: row.imageUrl,
    basis: row.basis === "ml" ? "ml" : row.basis === "g" ? "g" : null,
    quantity: row.quantity,
    unit: (UNITS as string[]).includes(row.unit ?? "") ? (row.unit as PortionUnit) : null,
    amount: row.amount,
    servingSize: row.servingSize,
    per100: row.per100 ? hydrateProfile(row.per100) : null,
    kcal: row.kcal,
    protein: row.protein,
    carbs: row.carbs,
    fat: row.fat,
  };
}

/** The signed-in user's entries of a day, in time order, or null when signed out. */
export const getMyDay = cache(async (day: string): Promise<EntryDTO[] | null> => {
  const user = await getCurrentUser();
  if (!user) return null;
  const rows = await prisma.foodEntry.findMany({
    where: { userId: user.id, day: toDbDate(day) },
    orderBy: [{ minute: "asc" }, { createdAt: "asc" }],
  });
  return rows.map(toEntryDTO);
});

/** One of the user's entries. */
export async function getEntry(userId: string, id: string): Promise<EntryDTO | null> {
  const row = await prisma.foodEntry.findFirst({ where: { id, userId } });
  return row && toEntryDTO(row);
}

/** What an entry holds, apart from its owner and placement. */
export interface EntryValues extends MacroTotals {
  kind: "food" | "quick";
  foodId?: string | null;
  name?: string | null;
  brand?: string | null;
  imageUrl?: string | null;
  basis?: string | null;
  per100?: NutrientProfile | null;
  quantity?: number | null;
  unit?: PortionUnit | null;
  amount?: number | null;
  servingSize?: number | null;
}

function columns(values: EntryValues) {
  const { per100, ...rest } = values;
  return { ...rest, per100: per100 ? (per100 as unknown as Prisma.InputJsonValue) : Prisma.DbNull };
}

export type AddEntryResult = { ok: true; entry: EntryDTO; repeated: boolean } | { ok: false; error: "limit" };

/**
 * Adds an entry. `clientId` is generated once per form: the same submission arriving twice
 * (a double tap, a retry after a dropped connection) returns the entry the first one created.
 */
export async function addEntry(userId: string, clientId: string, when: { day: string; minute: number }, values: EntryValues): Promise<AddEntryResult> {
  const existing = await prisma.foodEntry.findUnique({ where: { userId_clientId: { userId, clientId } } });
  if (existing) return { ok: true, entry: toEntryDTO(existing), repeated: true };
  if ((await prisma.foodEntry.count({ where: { userId } })) >= MAX_ENTRIES_PER_USER) return { ok: false, error: "limit" };
  try {
    const row = await prisma.foodEntry.create({ data: { userId, clientId, day: toDbDate(when.day), minute: when.minute, ...columns(values) } });
    return { ok: true, entry: toEntryDTO(row), repeated: false };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const row = await prisma.foodEntry.findUnique({ where: { userId_clientId: { userId, clientId } } });
      if (row) return { ok: true, entry: toEntryDTO(row), repeated: true };
    }
    throw error;
  }
}

/** Updates one of the user's entries. Returns null when it doesn't exist (any more). */
export async function updateEntry(userId: string, id: string, when: { day: string; minute: number }, values: EntryValues): Promise<EntryDTO | null> {
  const { count } = await prisma.foodEntry.updateMany({
    where: { id, userId },
    data: { day: toDbDate(when.day), minute: when.minute, ...columns(values) },
  });
  return count > 0 ? getEntry(userId, id) : null;
}

/** Deletes one of the user's entries. Returns false when there was none. */
export async function deleteEntry(userId: string, id: string): Promise<boolean> {
  const { count } = await prisma.foodEntry.deleteMany({ where: { id, userId } });
  return count > 0;
}
