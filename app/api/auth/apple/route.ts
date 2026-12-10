import type { NextRequest } from "next/server";
import { startOAuth } from "@/lib/auth/oauth";
import { appleAuthorizationUrl } from "@/lib/auth/providers/apple";

export function GET(request: NextRequest) {
  return startOAuth(request, "apple", appleAuthorizationUrl);
}
