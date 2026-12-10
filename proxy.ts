import type { NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";
import { SESSION_COOKIE, sessionCookieOptions } from "./lib/auth/cookies";
import { shouldRefreshSession, signSessionToken, verifySessionToken } from "./lib/auth/tokens";
import { routing } from "./i18n/routing";

const intl = createMiddleware(routing);

export default async function proxy(request: NextRequest) {
  const response = intl(request);

  // Sliding session: a visit pushes expiry back to a week from now, so a user stays signed in
  // on this browser as long as they come back within a week. Only reads the cookie (no
  // database), as the authentication guide recommends for Proxy.
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (token) {
    const session = await verifySessionToken(token);
    if (!session) {
      response.cookies.delete(SESSION_COOKIE);
    } else if (shouldRefreshSession(session)) {
      response.cookies.set(SESSION_COOKIE, await signSessionToken(session.userId), sessionCookieOptions());
    }
  }

  return response;
}

export const config = {
  // Skip API routes, Next internals and files with an extension.
  matcher: "/((?!api|_next|_vercel|.*\\..*).*)",
};
