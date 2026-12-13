import "server-only";
import { cache } from "react";
import { getCurrentUser } from "@/lib/auth/dal";
import { prisma } from "@/lib/db";
import type { UnitSystem } from "@/lib/tdee/units";
import { BODY_FAT_METHODS, type BodyFatMethod } from "./bodyFat";
import type { WeightDTO } from "./trend";

/**
 * Data Access Layer for weigh-ins. Every query is scoped by the owner's id, which callers get
 * from the session (never from the client).
 */

/** About 27 years of daily weigh-ins: enough for anyone, bounded for the table. */
export const MAX_WEIGHTS_PER_USER = 10_000;

const toDbDate = (date: string) => new Date(`${date}T00:00:00Z`);

/** The signed-in user's weigh-ins, oldest first, or null when signed out. */
export const getMyWeights = cache(async (): Promise<WeightDTO[] | null> => {
  const user = await getCurrentUser();
  if (!user) return null;
  const rows = await prisma.weightEntry.findMany({
    where: { userId: user.id },
    orderBy: { date: "asc" },
    select: { date: true, weightKg: true, unit: true, bodyFatPct: true, bodyFatMethod: true, measuredAt: true },
  });
  return rows.map((r) => {
    const method = (BODY_FAT_METHODS as string[]).includes(r.bodyFatMethod ?? "") ? (r.bodyFatMethod as BodyFatMethod) : null;
    return {
      date: r.date.toISOString().slice(0, 10),
      weightKg: r.weightKg,
      unit: r.unit === "imperial" ? "imperial" : "metric",
      bodyFatPct: method && r.bodyFatPct !== null ? r.bodyFatPct : null,
      bodyFatMethod: r.bodyFatPct !== null ? method : null,
      measuredAt: r.measuredAt?.toISOString() ?? null,
    };
  });
});

export type LogWeightResult = { ok: true; replaced: boolean } | { ok: false; error: "limit" };

/**
 * Logs the weight (and body fat, if any) of a day, replacing that day's entry if there is one:
 * body fat left out clears the day's previous one.
 */
export async function logWeight(
  userId: string,
  entry: { date: string; weightKg: number; unit: UnitSystem; bodyFatPct: number | null; bodyFatMethod: BodyFatMethod | null; measuredAt: string | null },
): Promise<LogWeightResult> {
  const date = toDbDate(entry.date);
  return prisma.$transaction(async (tx) => {
    const existing = await tx.weightEntry.findUnique({ where: { userId_date: { userId, date } }, select: { id: true } });
    if (!existing && (await tx.weightEntry.count({ where: { userId } })) >= MAX_WEIGHTS_PER_USER) {
      return { ok: false, error: "limit" } as const;
    }
    const values = {
      weightKg: entry.weightKg,
      unit: entry.unit,
      bodyFatPct: entry.bodyFatPct,
      bodyFatMethod: entry.bodyFatMethod,
      measuredAt: entry.measuredAt ? new Date(entry.measuredAt) : null,
    };
    await tx.weightEntry.upsert({
      where: { userId_date: { userId, date } },
      create: { userId, date, ...values },
      update: values,
    });
    return { ok: true, replaced: existing !== null } as const;
  });
}

/** Deletes the user's weigh-in of a day. Returns false when there was none. */
export async function deleteWeight(userId: string, date: string): Promise<boolean> {
  const { count } = await prisma.weightEntry.deleteMany({ where: { userId, date: toDbDate(date) } });
  return count > 0;
}
