"use server";

import { hasLocale } from "next-intl";
import { routing } from "@/i18n/routing";
import { sendSignInCode } from "@/lib/email/send-sign-in-code";
import { checkEmailCode, CODE_LENGTH, issueEmailCode } from "./email-code";
import { createSession, deleteSession } from "./session";
import { normalizeEmail, signInWithVerifiedEmail } from "./users";

export type EmailSignInState =
  | { step: "email"; email?: string; error?: "invalid_email" | "rate_limited" | "send_failed"; retryAfterSeconds?: number }
  | {
      step: "code";
      email: string;
      notice?: "resent";
      error?: "invalid_code" | "expired" | "too_many_attempts" | "cooldown" | "rate_limited" | "send_failed";
      retryAfterSeconds?: number;
    }
  | { step: "done" };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function readEmail(formData: FormData) {
  const raw = formData.get("email");
  if (typeof raw !== "string") return null;
  const email = normalizeEmail(raw);
  return email.length <= 254 && EMAIL_PATTERN.test(email) ? email : null;
}

async function sendCode(email: string, formData: FormData) {
  const issued = await issueEmailCode(email);
  if (!issued.ok) return { error: issued.reason, retryAfterSeconds: Math.ceil(issued.retryAfterMs / 1000) } as const;
  const locale = formData.get("locale");
  try {
    await sendSignInCode({ email, code: issued.code, locale: hasLocale(routing.locales, locale) ? locale : routing.defaultLocale });
  } catch (error) {
    console.error("[auth] could not send sign-in code", error);
    return { error: "send_failed" } as const;
  }
  return null;
}

/**
 * Passwordless email sign-in, in two steps driven by the form's `intent`:
 * "send" emails a code, "resend" emails a new one, "verify" checks it and opens the session.
 * Answers don't reveal whether an account exists for the email.
 */
export async function emailSignIn(_prev: EmailSignInState, formData: FormData): Promise<EmailSignInState> {
  const intent = formData.get("intent");
  const email = readEmail(formData);
  if (!email) return { step: "email", error: "invalid_email" };

  if (intent === "send") {
    const failure = await sendCode(email, formData);
    if (!failure) return { step: "code", email };
    // A code sent less than a minute ago is still valid: go type it.
    if (failure.error === "cooldown") return { step: "code", email };
    return { step: "email", email, error: failure.error, retryAfterSeconds: failure.retryAfterSeconds };
  }

  if (intent === "resend") {
    const failure = await sendCode(email, formData);
    return failure ? { step: "code", email, ...failure } : { step: "code", email, notice: "resent" };
  }

  if (intent === "verify") {
    const code = String(formData.get("code") ?? "").replace(/\D/g, "");
    if (code.length !== CODE_LENGTH) return { step: "code", email, error: "invalid_code" };
    const result = await checkEmailCode(email, code);
    if (result === "invalid") return { step: "code", email, error: "invalid_code" };
    if (result !== "ok") return { step: "code", email, error: result };
    await createSession(await signInWithVerifiedEmail(email));
    return { step: "done" };
  }

  return { step: "email", email };
}

export async function signOut() {
  await deleteSession();
}
