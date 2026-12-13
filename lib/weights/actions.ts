"use server";

import { refresh, revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth/dal";
import type { BodyFatMethod } from "./bodyFat";
import { deleteWeight, logWeight } from "./data";
import { parseWeightInput, type WeightInputError } from "./input";
import { dayNumber } from "./trend";

export type LogWeightState =
  | { status: "idle" }
  | { status: "saved"; date: string; weightKg: number; bodyFatPct: number | null; bodyFatMethod: BodyFatMethod | null; replaced: boolean }
  | { status: "error"; error: "unauthenticated" | "limit" | WeightInputError };

export type DeleteWeightResult = { ok: true } | { ok: false; error: "unauthenticated" | "not_found" };

/** Logs (or replaces) the weight of a day. Used with useActionState. */
export async function logWeightAction(_prev: LogWeightState, formData: FormData): Promise<LogWeightState> {
  const user = await getCurrentUser();
  if (!user) return { status: "error", error: "unauthenticated" };

  const parsed = parseWeightInput(
    {
      date: formData.get("date"),
      weight: formData.get("weight"),
      unit: formData.get("unit"),
      bodyFat: formData.get("bodyFat"),
      bodyFatMethod: formData.get("bodyFatMethod"),
      measuredAt: formData.get("measuredAt"),
    },
    new Date(),
  );
  if (!parsed.ok) return { status: "error", error: parsed.error };

  const result = await logWeight(user.id, parsed);
  if (!result.ok) return { status: "error", error: result.error };
  refresh();
  revalidatePath("/[locale]/dashboard", "page");
  const { date, weightKg, bodyFatPct, bodyFatMethod } = parsed;
  return { status: "saved", date, weightKg, bodyFatPct, bodyFatMethod, replaced: result.replaced };
}

/** Deletes one of the signed-in user's weigh-ins (ownership is checked in the query). */
export async function deleteWeightAction(date: string): Promise<DeleteWeightResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "unauthenticated" };
  if (typeof date !== "string" || dayNumber(date) === null) return { ok: false, error: "not_found" };
  const deleted = await deleteWeight(user.id, date);
  refresh(); // Even when not found: probably deleted from another tab, show the list as it is.
  return deleted ? { ok: true } : { ok: false, error: "not_found" };
}
