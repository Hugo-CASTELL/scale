import "server-only";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { appUrl, requireEnv } from "../env";
import { AuthFlowError, type OAuthProfile } from "../users";
import { pkceChallenge } from "./pkce";

// https://developers.google.com/identity/openid-connect/openid-connect
const AUTHORIZATION_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
const JWKS = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));
const ISSUERS = ["https://accounts.google.com", "accounts.google.com"];

const redirectUri = () => `${appUrl()}/api/auth/google/callback`;

export function googleAuthorizationUrl({ state, nonce, codeVerifier }: { state: string; nonce: string; codeVerifier: string }) {
  const url = new URL(AUTHORIZATION_ENDPOINT);
  url.search = new URLSearchParams({
    client_id: requireEnv("GOOGLE_CLIENT_ID"),
    redirect_uri: redirectUri(),
    response_type: "code",
    scope: "openid email profile",
    state,
    nonce,
    code_challenge: pkceChallenge(codeVerifier),
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();
  return url;
}

export async function googleProfile({ code, nonce, codeVerifier }: { code: string; nonce: string; codeVerifier: string }): Promise<OAuthProfile> {
  const clientId = requireEnv("GOOGLE_CLIENT_ID");
  const response = await fetch(TOKEN_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: requireEnv("GOOGLE_CLIENT_SECRET"),
      redirect_uri: redirectUri(),
      grant_type: "authorization_code",
      code_verifier: codeVerifier,
    }),
    cache: "no-store",
  });
  if (!response.ok) throw new AuthFlowError("provider_error");
  const { id_token } = (await response.json()) as { id_token?: string };
  if (!id_token) throw new AuthFlowError("provider_error");

  const { payload } = await jwtVerify(id_token, JWKS, { issuer: ISSUERS, audience: clientId });
  if (payload.nonce !== nonce || !payload.sub) throw new AuthFlowError("invalid_state");

  return {
    provider: "google",
    providerAccountId: payload.sub,
    email: typeof payload.email === "string" ? payload.email : undefined,
    emailVerified: payload.email_verified === true,
    name: typeof payload.name === "string" ? payload.name : undefined,
    image: typeof payload.picture === "string" ? payload.picture : undefined,
  };
}
