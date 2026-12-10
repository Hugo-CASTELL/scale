import type { NextRequest } from "next/server";
import { finishOAuth } from "@/lib/auth/oauth";
import { googleProfile } from "@/lib/auth/providers/google";

export function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  return finishOAuth(
    request,
    "google",
    { state: params.get("state"), code: params.get("code"), error: params.get("error") },
    (tx, code) => googleProfile({ code, nonce: tx.nonce, codeVerifier: tx.codeVerifier ?? "" }),
  );
}
