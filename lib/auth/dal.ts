import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { prisma } from "@/lib/db";
import { isUnitSystem, type UnitSystem } from "@/lib/tdee/units";
import { SESSION_COOKIE } from "./cookies";
import { verifySessionToken } from "./tokens";

/** Data Access Layer: the only place that turns the session cookie into a user. */

/** Optimistic check: a valid signed session cookie, no database access. */
export const getSession = cache(async () => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return verifySessionToken(token);
});

export type CurrentUser = {
  id: string;
  email: string;
  name: string | null;
  image: string | null;
  /** Preferred unit system, null until the user picks one. */
  unit: UnitSystem | null;
};

/** The signed-in user, or null. Returns only the fields the UI needs (DTO). */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await getSession();
  if (!session) return null;
  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true, email: true, name: true, image: true, unit: true },
  });
  return user && { ...user, unit: isUnitSystem(user.unit) ? user.unit : null };
});
