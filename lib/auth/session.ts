import "server-only";
import { cookies } from "next/headers";
import { SESSION_COOKIE, sessionCookieOptions } from "./cookies";
import { signSessionToken } from "./tokens";

/** Signs a new session for the user and stores it in the cookie (Server Actions / Route Handlers). */
export async function createSession(userId: string) {
  const token = await signSessionToken(userId);
  (await cookies()).set(SESSION_COOKIE, token, sessionCookieOptions());
}

export async function deleteSession() {
  (await cookies()).delete(SESSION_COOKIE);
}
