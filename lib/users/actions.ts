"use server";

import { refresh } from "next/cache";
import { getCurrentUser } from "@/lib/auth/dal";
import { prisma } from "@/lib/db";
import { isUnitSystem } from "@/lib/tdee/units";

export type SetUnitResult = { ok: true } | { ok: false; error: "unauthenticated" | "invalid" };

/** Saves the signed-in user's preferred unit system (kg or lb), used across the dashboard. */
export async function setUnitAction(unit: unknown): Promise<SetUnitResult> {
  if (!isUnitSystem(unit)) return { ok: false, error: "invalid" };
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "unauthenticated" };
  await prisma.user.update({ where: { id: user.id }, data: { unit } });
  refresh();
  return { ok: true };
}
