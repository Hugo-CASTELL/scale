import "server-only";
import { cookies } from "next/headers";
import { isTimeZone, localNow, TZ_COOKIE } from "./day";

/**
 * Today and the time now on the user's clock, from the time zone the diary keeps in a cookie
 * (UTC until the browser has told it). Reads a cookie: call it inside a <Suspense> boundary.
 */
export async function getUserNow(): Promise<{ day: string; minute: number; timeZone: string | null }> {
  const raw = (await cookies()).get(TZ_COOKIE)?.value;
  const zone = raw ? decodeURIComponent(raw) : null;
  const timeZone = isTimeZone(zone) ? zone : null;
  return { ...localNow(new Date(), timeZone ?? "UTC"), timeZone };
}
