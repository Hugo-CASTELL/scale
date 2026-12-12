import "server-only";
import { cache } from "react";
import { getCurrentUser } from "@/lib/auth/dal";
import { enabledProviders } from "@/lib/auth/env";
import { prisma } from "@/lib/db";
import type { Prisma } from "@/lib/generated/prisma/client";
import { GOAL_PRESET_OPTIONS, type GoalPreset } from "@/lib/tdee/goal";
import { hydrateState, MODES, type Mode, type TdeeState } from "@/lib/tdee/state";
import type { UnitSystem } from "@/lib/tdee/units";
import { summarizeGoal, type GoalDTO } from "./summary";

/**
 * Data Access Layer for pinned calorie goals. Every query is scoped by the owner's id, which
 * callers get from the session (never from the client).
 */

/** Generous ceiling so one account can't fill the table. */
export const MAX_GOALS_PER_USER = 200;

const goalSelect = {
  id: true,
  kcal: true,
  maintenance: true,
  bmr: true,
  goalPreset: true,
  ratePct: true,
  mode: true,
  weightKg: true,
  pinnedAt: true,
  replacedAt: true,
  inputs: true,
} as const satisfies Prisma.CalorieGoalSelect;

type GoalRow = Prisma.CalorieGoalGetPayload<{ select: typeof goalSelect }>;

function toDTO(row: GoalRow): GoalDTO {
  // Only the unit system and sex leave the server; the rest of the inputs stays here.
  const inputs = row.inputs as { unit?: unknown; sex?: unknown } | null;
  const unit = inputs?.unit === "imperial" ? "imperial" : "metric";
  return {
    unit,
    sex: inputs?.sex === "female" ? "female" : "male",
    id: row.id,
    kcal: row.kcal,
    maintenance: row.maintenance,
    bmr: row.bmr,
    goalPreset: (GOAL_PRESET_OPTIONS as string[]).includes(row.goalPreset) ? (row.goalPreset as GoalPreset) : "custom",
    ratePct: row.ratePct,
    mode: (MODES as string[]).includes(row.mode) ? (row.mode as Mode) : "quick",
    weightKg: row.weightKg,
    pinnedAt: row.pinnedAt.toISOString(),
    replacedAt: row.replacedAt?.toISOString() ?? null,
  };
}

export interface MyGoals {
  current: GoalDTO | null;
  /** Replaced goals, newest first. */
  previous: GoalDTO[];
}

/** The signed-in user's goals, or null when signed out. */
export const getMyGoals = cache(async (): Promise<MyGoals | null> => {
  const user = await getCurrentUser();
  if (!user) return null;
  const rows = await prisma.calorieGoal.findMany({
    where: { userId: user.id },
    orderBy: { pinnedAt: "desc" },
    select: goalSelect,
  });
  const goals = rows.map(toDTO);
  return {
    current: goals.find((g) => g.replacedAt === null) ?? null,
    previous: goals.filter((g) => g.replacedAt !== null),
  };
});

export type PinStatus =
  | { signedIn: false; providers: ReturnType<typeof enabledProviders> }
  | { signedIn: true; currentKcal: number | null; unit: UnitSystem | null };

/** What the calculator needs from the session: who is signed in, the current goal's target, the unit setting. */
export async function getPinStatus(): Promise<PinStatus> {
  const user = await getCurrentUser();
  if (!user) return { signedIn: false, providers: enabledProviders() };
  const current = await prisma.calorieGoal.findFirst({
    where: { userId: user.id, replacedAt: null },
    orderBy: { pinnedAt: "desc" },
    select: { kcal: true },
  });
  return { signedIn: true, currentKcal: current?.kcal ?? null, unit: user.unit };
}

export type PinResult = { ok: true; kcal: number } | { ok: false; error: "incomplete" | "limit" };

/** Pins the calculator state as the user's current goal; the previous one is kept as replaced. */
export async function pinGoal(userId: string, state: TdeeState): Promise<PinResult> {
  const summary = summarizeGoal(state);
  if (!summary) return { ok: false, error: "incomplete" };
  // JSONB doesn't keep key order: compare states rebuilt in the canonical (default) order.
  const inputs = JSON.stringify(hydrateState(state));

  return prisma.$transaction(async (tx) => {
    const current = await tx.calorieGoal.findFirst({
      where: { userId, replacedAt: null },
      orderBy: { pinnedAt: "desc" },
      select: { kcal: true, inputs: true },
    });
    // Pinning the same thing twice (double click, second tab) changes nothing.
    if (current && current.kcal === summary.kcal && JSON.stringify(hydrateState(current.inputs)) === inputs) {
      return { ok: true, kcal: summary.kcal } as const;
    }
    if ((await tx.calorieGoal.count({ where: { userId } })) >= MAX_GOALS_PER_USER) {
      return { ok: false, error: "limit" } as const;
    }
    const now = new Date();
    await tx.calorieGoal.updateMany({ where: { userId, replacedAt: null }, data: { replacedAt: now } });
    await tx.calorieGoal.create({
      data: { userId, ...summary, inputs: state as unknown as Prisma.InputJsonValue, pinnedAt: now },
    });
    return { ok: true, kcal: summary.kcal } as const;
  });
}

/**
 * Deletes one of the user's goals. Deleting the current goal makes the most recent remaining
 * one current again. Returns false when no goal with this id belongs to the user.
 */
export async function deleteGoal(userId: string, id: string): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    const goal = await tx.calorieGoal.findFirst({ where: { id, userId }, select: { replacedAt: true } });
    if (!goal) return false;
    await tx.calorieGoal.delete({ where: { id } });
    if (goal.replacedAt === null) {
      const latest = await tx.calorieGoal.findFirst({ where: { userId }, orderBy: { pinnedAt: "desc" }, select: { id: true } });
      if (latest) await tx.calorieGoal.update({ where: { id: latest.id }, data: { replacedAt: null } });
    }
    return true;
  });
}
