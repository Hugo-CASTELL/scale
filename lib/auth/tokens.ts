import { jwtVerify, SignJWT, type JWTPayload } from "jose";
import { requireEnv } from "./env";

/**
 * Stateless session and OAuth transaction tokens, signed with HS256 (jose).
 *
 * This module doesn't touch `next/headers`, so `proxy.ts` can use it too. Each token kind has
 * its own audience so one can never be replayed as the other, even though they share a key.
 */

const ISSUER = "scale";
const ALG = "HS256";

/** A session lasts a week after the last visit: `proxy.ts` re-issues it as the user comes back. */
export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;
/** Re-issue the session at most once a day, so not every response carries a Set-Cookie. */
export const SESSION_REFRESH_AFTER_SECONDS = 24 * 60 * 60;

let cachedKey: Uint8Array | undefined;
function key(): Uint8Array {
  if (!cachedKey) {
    const secret = requireEnv("AUTH_SECRET");
    if (secret.length < 32) throw new Error("AUTH_SECRET must be at least 32 characters (openssl rand -base64 32).");
    cachedKey = new TextEncoder().encode(secret);
  }
  return cachedKey;
}

async function sign(payload: JWTPayload, audience: string, ttlSeconds: number, subject?: string) {
  const jwt = new SignJWT(payload)
    .setProtectedHeader({ alg: ALG })
    .setIssuer(ISSUER)
    .setAudience(audience)
    .setIssuedAt()
    .setExpirationTime(`${ttlSeconds}s`);
  if (subject) jwt.setSubject(subject);
  return jwt.sign(key());
}

async function verify(token: string | undefined, audience: string): Promise<JWTPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(), { algorithms: [ALG], issuer: ISSUER, audience });
    return payload;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------------------------
// Session

export type Session = { userId: string; issuedAt: number };

export function signSessionToken(userId: string) {
  return sign({}, "session", SESSION_TTL_SECONDS, userId);
}

export async function verifySessionToken(token: string | undefined): Promise<Session | null> {
  const payload = await verify(token, "session");
  if (!payload?.sub || typeof payload.iat !== "number") return null;
  return { userId: payload.sub, issuedAt: payload.iat };
}

export function shouldRefreshSession(session: Session, now = Date.now()) {
  return now / 1000 - session.issuedAt >= SESSION_REFRESH_AFTER_SECONDS;
}

// ---------------------------------------------------------------------------------------------
// OAuth transaction (state, nonce, PKCE verifier, where to go back), kept for the round trip.

export const OAUTH_TX_TTL_SECONDS = 10 * 60;

export type OAuthTransaction = {
  provider: "google" | "apple";
  state: string;
  nonce: string;
  codeVerifier?: string;
  returnTo: string;
};

export function signOAuthTransaction(tx: OAuthTransaction) {
  return sign({ tx }, "oauth-tx", OAUTH_TX_TTL_SECONDS);
}

export async function verifyOAuthTransaction(token: string | undefined): Promise<OAuthTransaction | null> {
  const payload = await verify(token, "oauth-tx");
  const tx = payload?.tx as OAuthTransaction | undefined;
  if (!tx || typeof tx.state !== "string" || typeof tx.nonce !== "string" || typeof tx.returnTo !== "string") return null;
  return tx;
}
