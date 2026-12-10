import type { NextRequest } from "next/server";
import { finishOAuth } from "@/lib/auth/oauth";
import { appleProfile } from "@/lib/auth/providers/apple";

/** Apple answers with a form POST (response_mode=form_post). */
export async function POST(request: NextRequest) {
  const form = await request.formData();
  const field = (name: string) => {
    const value = form.get(name);
    return typeof value === "string" ? value : null;
  };
  return finishOAuth(
    request,
    "apple",
    { state: field("state"), code: field("code"), error: field("error") },
    (tx, code) => appleProfile({ code, nonce: tx.nonce, user: field("user") }),
  );
}
