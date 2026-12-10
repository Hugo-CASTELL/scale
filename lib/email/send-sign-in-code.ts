import "server-only";
import { getTranslations } from "next-intl/server";
import { Resend } from "resend";
import type { routing } from "@/i18n/routing";
import { isProduction, requireEnv } from "@/lib/auth/env";

type Locale = (typeof routing.locales)[number];

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Sends the one-time sign-in code. Without RESEND_API_KEY in development, logs it instead. */
export async function sendSignInCode({ email, code, locale }: { email: string; code: string; locale: Locale }) {
  const t = await getTranslations({ locale, namespace: "Auth.email" });
  const subject = t("subject", { code });
  const text = `${t("intro")}\n\n${code}\n\n${t("expiry")}\n${t("ignore")}`;
  const html = `<!doctype html><html lang="${locale}"><body style="font-family:system-ui,sans-serif;color:#161514;background:#f8f5ee;padding:32px">
<p style="font-size:16px">${escapeHtml(t("intro"))}</p>
<p style="font-size:32px;font-weight:700;letter-spacing:0.25em;font-family:ui-monospace,monospace">${code}</p>
<p style="font-size:14px;color:#5f5b55">${escapeHtml(t("expiry"))}<br>${escapeHtml(t("ignore"))}</p>
</body></html>`;

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    if (isProduction) throw new Error("RESEND_API_KEY is not set.");
    console.info(`[auth] RESEND_API_KEY not set, sign-in code for ${email}: ${code}`);
    return;
  }

  const { error } = await new Resend(apiKey).emails.send({ from: requireEnv("EMAIL_FROM"), to: email, subject, text, html });
  if (error) throw new Error(`Resend: ${error.name}: ${error.message}`);
}
