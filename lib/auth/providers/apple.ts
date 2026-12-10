import "server-only";
import { createRemoteJWKSet, importPKCS8, jwtVerify, SignJWT } from "jose";
import { appUrl, requireEnv } from "../env";
import { AuthFlowError, type OAuthProfile } from "../users";

// https://developer.apple.com/documentation/signinwithapplerestapi
const ISSUER = "https://appleid.apple.com";
const AUTHORIZATION_ENDPOINT = "https://appleid.apple.com/auth/authorize";
const TOKEN_ENDPOINT = "https://appleid.apple.com/auth/token";
const JWKS = createRemoteJWKSet(new URL("https://appleid.apple.com/auth/keys"));

const redirectUri = () => `${appUrl()}/api/auth/apple/callback`;

export function appleAuthorizationUrl({ state, nonce }: { state: string; nonce: string }) {
  const url = new URL(AUTHORIZATION_ENDPOINT);
  url.search = new URLSearchParams({
    client_id: requireEnv("APPLE_CLIENT_ID"),
    redirect_uri: redirectUri(),
    response_type: "code",
    // Requesting name/email requires form_post: Apple POSTs the result back to the callback.
    response_mode: "form_post",
    scope: "name email",
    state,
    nonce,
  }).toString();
  return url;
}

/** Apple's client secret is a short-lived ES256 JWT signed with the .p8 key. */
async function clientSecret() {
  const pem = requireEnv("APPLE_PRIVATE_KEY").replace(/\\n/g, "\n");
  const key = await importPKCS8(pem, "ES256");
  return new SignJWT({})
    .setProtectedHeader({ alg: "ES256", kid: requireEnv("APPLE_KEY_ID") })
    .setIssuer(requireEnv("APPLE_TEAM_ID"))
    .setSubject(requireEnv("APPLE_CLIENT_ID"))
    .setAudience(ISSUER)
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(key);
}

/** Apple sends the user's name only on the very first authorization, in the `user` form field. */
function parseName(user: string | null): string | undefined {
  if (!user) return undefined;
  try {
    const { name } = JSON.parse(user) as { name?: { firstName?: string; lastName?: string } };
    const full = [name?.firstName, name?.lastName].filter(Boolean).join(" ").trim();
    return full ? full.slice(0, 200) : undefined;
  } catch {
    return undefined;
  }
}

export async function appleProfile({ code, nonce, user }: { code: string; nonce: string; user: string | null }): Promise<OAuthProfile> {
  const clientId = requireEnv("APPLE_CLIENT_ID");
  const response = await fetch(TOKEN_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: await clientSecret(),
      code,
      grant_type: "authorization_code",
      redirect_uri: redirectUri(),
    }),
    cache: "no-store",
  });
  if (!response.ok) throw new AuthFlowError("provider_error");
  const { id_token } = (await response.json()) as { id_token?: string };
  if (!id_token) throw new AuthFlowError("provider_error");

  const { payload } = await jwtVerify(id_token, JWKS, { issuer: ISSUER, audience: clientId });
  if (payload.nonce !== nonce || !payload.sub) throw new AuthFlowError("invalid_state");

  return {
    provider: "apple",
    providerAccountId: payload.sub,
    email: typeof payload.email === "string" ? payload.email : undefined,
    // Apple has sent this as a boolean and as the string "true".
    emailVerified: payload.email_verified === true || payload.email_verified === "true",
    name: parseName(user),
  };
}
