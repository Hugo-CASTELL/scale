/** Reads a required environment variable at call time (never at module load, so builds don't need secrets). */
export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}. See .env.example.`);
  return value;
}

/** Public origin of the app, without trailing slash. Used to build OAuth redirect URIs. */
export function appUrl(): string {
  return requireEnv("APP_URL").replace(/\/+$/, "");
}

export const isProduction = process.env.NODE_ENV === "production";

/** Which OAuth providers have credentials configured; the sign-in modal only shows those. */
export function enabledProviders() {
  return {
    google: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
    apple: Boolean(
      process.env.APPLE_CLIENT_ID && process.env.APPLE_TEAM_ID && process.env.APPLE_KEY_ID && process.env.APPLE_PRIVATE_KEY,
    ),
  };
}
