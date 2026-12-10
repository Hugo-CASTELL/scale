import { isProduction } from "./env";
import { OAUTH_TX_TTL_SECONDS, SESSION_TTL_SECONDS } from "./tokens";

/** Recommended options from the Next.js authentication guide: HttpOnly, Secure, SameSite, Max-Age, Path. */
export const SESSION_COOKIE = "session";

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax" as const,
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  };
}

/**
 * Apple returns with a cross-site POST (response_mode=form_post), which only carries cookies
 * marked SameSite=None (which requires Secure; browsers accept Secure cookies on http://localhost).
 */
export const OAUTH_TX_COOKIE = "oauth_tx";

export function oauthTxCookieOptions() {
  return {
    httpOnly: true,
    secure: true,
    sameSite: "none" as const,
    path: "/api/auth",
    maxAge: OAUTH_TX_TTL_SECONDS,
  };
}
