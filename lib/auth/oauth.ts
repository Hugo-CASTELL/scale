import "server-only";
import { errors as joseErrors } from "jose";
import { NextResponse, type NextRequest } from "next/server";
import { OAUTH_TX_COOKIE, oauthTxCookieOptions, SESSION_COOKIE, sessionCookieOptions } from "./cookies";
import { appUrl, enabledProviders } from "./env";
import { randomToken } from "./providers/pkce";
import { safeReturnTo, withAuthError } from "./return-to";
import { signOAuthTransaction, signSessionToken, verifyOAuthTransaction, type OAuthTransaction } from "./tokens";
import { AuthFlowError, signInWithOAuth, type OAuthProfile } from "./users";

type Provider = OAuthTransaction["provider"];

/** Redirects to an absolute URL on APP_URL (the request URL may be an internal host behind a proxy). */
function redirectTo(path: string) {
  // 303 so a POST callback (Apple) is followed by a GET.
  return NextResponse.redirect(new URL(path, appUrl()), 303);
}

/**
 * Step 1: remember state/nonce/PKCE and the page to come back to in a short-lived signed cookie,
 * then send the browser to the provider.
 */
export async function startOAuth(
  request: NextRequest,
  provider: Provider,
  authorizationUrl: (tx: OAuthTransaction & { codeVerifier: string }) => URL,
) {
  const returnTo = safeReturnTo(request.nextUrl.searchParams.get("returnTo"));
  if (!enabledProviders()[provider]) return redirectTo(withAuthError(returnTo, "provider_disabled"));

  const tx = { provider, state: randomToken(), nonce: randomToken(), codeVerifier: randomToken(), returnTo };
  const response = NextResponse.redirect(authorizationUrl(tx), 303);
  response.cookies.set(OAUTH_TX_COOKIE, await signOAuthTransaction(tx), oauthTxCookieOptions());
  return response;
}

/**
 * Step 2: check the provider's answer against the stored transaction, resolve the user and set
 * the session cookie, then go back to the page the user signed in from.
 */
export async function finishOAuth(
  request: NextRequest,
  provider: Provider,
  params: { state: string | null; code: string | null; error: string | null },
  getProfile: (tx: OAuthTransaction, code: string) => Promise<OAuthProfile>,
) {
  const tx = await verifyOAuthTransaction(request.cookies.get(OAUTH_TX_COOKIE)?.value);
  const returnTo = safeReturnTo(tx?.returnTo);

  const fail = (code: string) => {
    const response = redirectTo(withAuthError(returnTo, code));
    response.cookies.delete({ name: OAUTH_TX_COOKIE, path: oauthTxCookieOptions().path });
    return response;
  };

  if (!tx || tx.provider !== provider || !params.state || params.state !== tx.state) return fail("invalid_state");
  // e.g. "access_denied" (Google) / "user_cancelled_authorize" (Apple): the user closed the consent screen.
  if (params.error) return fail("cancelled");
  if (!params.code) return fail("provider_error");

  try {
    const userId = await signInWithOAuth(await getProfile(tx, params.code));
    const response = redirectTo(returnTo);
    response.cookies.delete({ name: OAUTH_TX_COOKIE, path: oauthTxCookieOptions().path });
    response.cookies.set(SESSION_COOKIE, await signSessionToken(userId), sessionCookieOptions());
    return response;
  } catch (error) {
    if (error instanceof AuthFlowError) return fail(error.code);
    if (error instanceof joseErrors.JOSEError) return fail("invalid_state");
    console.error(`[auth] ${provider} sign-in failed`, error);
    return fail("provider_error");
  }
}
