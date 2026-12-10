"use server";

import { refresh, revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth/dal";
import { hydrateState } from "@/lib/tdee/state";
import { deleteGoal, pinGoal } from "./data";

export type PinGoalState =
  | { status: "idle" }
  | { status: "pinned"; kcal: number }
  | { status: "error"; error: "unauthenticated" | "incomplete" | "limit" | "invalid" };

export type DeleteGoalResult = { ok: true } | { ok: false; error: "unauthenticated" | "not_found" };

/** A calculator state serializes to well under this; anything bigger is not from our form. */
const MAX_STATE_BYTES = 4096;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Pins the calculator state as the user's goal. The target is recomputed here from the
 * inputs: figures sent by the browser are never trusted. Used with useActionState.
 */
export async function pinGoalAction(_prev: PinGoalState, formData: FormData): Promise<PinGoalState> {
  const user = await getCurrentUser();
  if (!user) return { status: "error", error: "unauthenticated" };

  const raw = formData.get("state");
  if (typeof raw !== "string" || raw.length > MAX_STATE_BYTES) return { status: "error", error: "invalid" };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { status: "error", error: "invalid" };
  }

  const result = await pinGoal(user.id, hydrateState(parsed));
  if (!result.ok) return { status: "error", error: result.error };
  refresh();
  // The dashboard may already sit in the client cache from a prefetch.
  revalidatePath("/[locale]/dashboard", "page");
  return { status: "pinned", kcal: result.kcal };
}

/** Deletes one of the signed-in user's goals (ownership is checked in the query). */
export async function deleteGoalAction(id: string): Promise<DeleteGoalResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "unauthenticated" };
  if (typeof id !== "string" || !UUID.test(id)) return { ok: false, error: "not_found" };
  const deleted = await deleteGoal(user.id, id);
  if (!deleted) {
    refresh(); // Probably deleted from another tab: show the list as it is now.
    return { ok: false, error: "not_found" };
  }
  refresh();
  // The calculator's "Pinned" state depends on the current goal.
  revalidatePath("/[locale]/tdee", "page");
  return { ok: true };
}
