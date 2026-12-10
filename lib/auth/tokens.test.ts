import { SignJWT } from "jose";
import { beforeAll, describe, expect, it } from "vitest";
import {
  SESSION_REFRESH_AFTER_SECONDS,
  shouldRefreshSession,
  signOAuthTransaction,
  signSessionToken,
  verifyOAuthTransaction,
  verifySessionToken,
} from "./tokens";

const SECRET = "test-secret-test-secret-test-secret-123";

beforeAll(() => {
  process.env.AUTH_SECRET = SECRET;
});

describe("session tokens", () => {
  it("round-trips the user id", async () => {
    const session = await verifySessionToken(await signSessionToken("user-1"));
    expect(session?.userId).toBe("user-1");
  });

  it("rejects missing, tampered and foreign tokens", async () => {
    expect(await verifySessionToken(undefined)).toBeNull();
    const token = await signSessionToken("user-1");
    expect(await verifySessionToken(token.slice(0, -2) + "xx")).toBeNull();
    const otherKey = await new SignJWT({}).setProtectedHeader({ alg: "HS256" }).setSubject("user-1").sign(new TextEncoder().encode("x".repeat(40)));
    expect(await verifySessionToken(otherKey)).toBeNull();
  });

  it("rejects expired tokens", async () => {
    const expired = await new SignJWT({})
      .setProtectedHeader({ alg: "HS256" })
      .setIssuer("scale")
      .setAudience("session")
      .setSubject("user-1")
      .setIssuedAt(Math.floor(Date.now() / 1000) - 8 * 24 * 3600)
      .setExpirationTime(Math.floor(Date.now() / 1000) - 24 * 3600)
      .sign(new TextEncoder().encode(SECRET));
    expect(await verifySessionToken(expired)).toBeNull();
  });

  it("does not accept an OAuth transaction as a session, or the reverse", async () => {
    const tx = await signOAuthTransaction({ provider: "google", state: "s", nonce: "n", codeVerifier: "v", returnTo: "/" });
    expect(await verifySessionToken(tx)).toBeNull();
    expect(await verifyOAuthTransaction(await signSessionToken("user-1"))).toBeNull();
    expect(await verifyOAuthTransaction(tx)).toMatchObject({ provider: "google", state: "s", nonce: "n" });
  });

  it("refreshes only once the token is a day old", () => {
    const now = Date.now();
    const issuedAt = Math.floor(now / 1000);
    expect(shouldRefreshSession({ userId: "u", issuedAt }, now)).toBe(false);
    expect(shouldRefreshSession({ userId: "u", issuedAt: issuedAt - SESSION_REFRESH_AFTER_SECONDS }, now)).toBe(true);
  });
});
