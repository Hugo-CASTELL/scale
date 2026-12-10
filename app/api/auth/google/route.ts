import type { NextRequest } from "next/server";
import { startOAuth } from "@/lib/auth/oauth";
import { googleAuthorizationUrl } from "@/lib/auth/providers/google";

export function GET(request: NextRequest) {
  return startOAuth(request, "google", googleAuthorizationUrl);
}
