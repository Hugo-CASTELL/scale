/**
 * Keeps post-sign-in redirects on this site: only absolute paths are accepted, never
 * protocol-relative (`//evil.com`) or backslash tricks (`/\evil.com`), nor API routes.
 */
export function safeReturnTo(value: unknown, fallback = "/"): string {
  if (typeof value !== "string" || value.length > 512) return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return fallback;
  if (/[\u0000-\u001f]/.test(value)) return fallback;
  if (value === "/api" || value.startsWith("/api/")) return fallback;
  return value;
}

/** Appends `auth_error=<code>` to a (safe) return path, so the sign-in modal can show it. */
export function withAuthError(returnTo: string, code: string): string {
  const url = new URL(returnTo, "http://local");
  url.searchParams.set("auth_error", code);
  return url.pathname + url.search + url.hash;
}
