"use client";

import { usePathname } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useActionState, useEffect, useId, useRef, useState, type RefObject } from "react";
import { emailSignIn, type EmailSignInState } from "@/lib/auth/actions";
import type messages from "@/messages/en.json";
import { AppleIcon, GoogleIcon } from "./ProviderIcons";

type ErrorCode = keyof (typeof messages)["Auth"]["errors"];

const OAUTH_ERRORS = new Set<string>(["cancelled", "invalid_state", "email_unverified", "provider_error", "provider_disabled"]);

const providerButton =
  "focus-ring flex min-h-11 w-full items-center justify-center gap-3 rounded-full border border-line px-5 font-medium transition-colors hover:border-ink";
const primaryButton =
  "focus-ring inline-flex min-h-11 w-full items-center justify-center rounded-full bg-ink px-6 font-medium text-paper transition-opacity disabled:opacity-60";
const linkButton = "focus-ring rounded text-sm text-ink-2 underline underline-offset-4 hover:text-ink disabled:opacity-60";

const headerTrigger = "focus-ring inline-flex h-9 items-center rounded-full bg-ink px-4 text-sm font-medium text-paper";

/**
 * Sign-in button and its modal. Several can live on a page (inline prompts, the header menu):
 * only the one with `handleOAuthErrors` (the header's) reopens to explain a failed OAuth callback.
 */
export function SignInDialog({
  providers,
  label,
  triggerClassName = headerTrigger,
  handleOAuthErrors = false,
}: {
  providers: { google: boolean; apple: boolean };
  /** Trigger text; defaults to "Sign in". */
  label?: string;
  triggerClassName?: string;
  handleOAuthErrors?: boolean;
}) {
  const t = useTranslations("Auth");
  const dialogRef = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" aria-haspopup="dialog" onClick={() => dialogRef.current?.showModal()} className={triggerClassName}>
        {label ?? t("signIn")}
      </button>
      <SignInModal ref={dialogRef} providers={providers} handleOAuthErrors={handleOAuthErrors} />
    </>
  );
}

/** The sign-in modal alone, for callers with their own trigger: open it with `ref.current.showModal()`. */
export function SignInModal({
  ref,
  providers,
  handleOAuthErrors = false,
}: {
  ref: RefObject<HTMLDialogElement | null>;
  providers: { google: boolean; apple: boolean };
  handleOAuthErrors?: boolean;
}) {
  const t = useTranslations("Auth");
  const locale = useLocale();
  // From next/navigation (not next-intl), so it keeps the locale prefix: OAuth returns here.
  const pathname = usePathname();
  const dialogRef = ref;
  const codeRef = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const errorId = useId();

  const [state, action, pending] = useActionState<EmailSignInState, FormData>(emailSignIn, { step: "email" });
  const [email, setEmail] = useState("");
  const [editingEmail, setEditingEmail] = useState(false);
  const [oauthError, setOauthError] = useState<string | null>(null);

  // An OAuth callback that failed comes back with ?auth_error=…: reopen the modal to explain.
  useEffect(() => {
    if (!handleOAuthErrors) return;
    const url = new URL(window.location.href);
    const code = url.searchParams.get("auth_error");
    if (!code) return;
    url.searchParams.delete("auth_error");
    window.history.replaceState(window.history.state, "", url);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of the URL after hydration
    setOauthError(OAUTH_ERRORS.has(code) ? code : "unknown");
    dialogRef.current?.showModal();
  }, [handleOAuthErrors, dialogRef]);

  const step = state.step === "code" && !editingEmail ? "code" : "email";

  // Move focus to the code field once the code is sent (the email field it replaces is gone).
  useEffect(() => {
    if (step === "code") codeRef.current?.focus();
  }, [step, state]);
  const error = state.step !== "done" && !editingEmail ? state.error : undefined;
  const errorText = (code: string, retryAfterSeconds = 0) =>
    t(`errors.${code as ErrorCode}`, { seconds: retryAfterSeconds, minutes: Math.max(1, Math.ceil(retryAfterSeconds / 60)) });
  const message = error ? errorText(error, state.step !== "done" ? state.retryAfterSeconds : 0) : oauthError ? errorText(oauthError) : null;

  const returnTo = encodeURIComponent(pathname);
  const hasProviders = providers.google || providers.apple;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      // Light dismiss: Escape or a click on the backdrop closes it.
      closedby="any"
      onClose={() => setOauthError(null)}
      className="m-auto w-[min(100%-2rem,26rem)] rounded-[28px] border border-line bg-paper p-0 text-ink backdrop:bg-ink/40 backdrop:backdrop-blur-sm"
    >
      <div className="flex flex-col gap-6 p-6 sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <h2 id={titleId} className="font-display text-2xl font-semibold tracking-[-0.03em]">
            {t("dialogTitle")}
            <span className="text-accent">.</span>
          </h2>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            className="focus-ring -mt-1 -mr-2 grid size-9 place-items-center rounded-full text-ink-2 hover:text-ink"
          >
            <span aria-hidden="true" className="text-xl leading-none">
              ×
            </span>
            <span className="sr-only">{t("close")}</span>
          </button>
        </div>

        <p className="-mt-3 text-sm text-ink-2">{t("dialogIntro")}</p>

        {message && (
          <p id={errorId} role="alert" className="rounded-2xl bg-alert-soft px-4 py-3 text-sm text-alert">
            {message}
          </p>
        )}

        {hasProviders && step === "email" && (
          <>
            <div className="flex flex-col gap-3">
              {providers.google && (
                <a href={`/api/auth/google?returnTo=${returnTo}`} className={providerButton}>
                  <GoogleIcon />
                  {t("continueWithGoogle")}
                </a>
              )}
              {providers.apple && (
                <a href={`/api/auth/apple?returnTo=${returnTo}`} className={providerButton}>
                  <AppleIcon />
                  {t("continueWithApple")}
                </a>
              )}
            </div>
            <div className="caps flex items-center gap-3 text-ink-2" aria-hidden="true">
              <span className="h-px flex-1 bg-line" />
              {t("or")}
              <span className="h-px flex-1 bg-line" />
            </div>
          </>
        )}

        <form action={action} onSubmit={() => setEditingEmail(false)} className="flex flex-col gap-4">
          <input type="hidden" name="locale" value={locale} />
          {step === "email" ? (
            <>
              <label className="flex flex-col gap-2">
                <span className="caps text-ink-2">{t("emailLabel")}</span>
                <input
                  className="input"
                  type="email"
                  name="email"
                  required
                  autoComplete="email"
                  inputMode="email"
                  placeholder={t("emailPlaceholder")}
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  aria-invalid={error === "invalid_email" || undefined}
                  aria-describedby={message ? errorId : undefined}
                />
              </label>
              <button type="submit" name="intent" value="send" disabled={pending} className={primaryButton}>
                {pending ? t("sending") : t("sendCode")}
              </button>
            </>
          ) : (
            <>
              <input type="hidden" name="email" value={state.step === "code" ? state.email : email} />
              <p className="text-sm" aria-live="polite">
                {state.step === "code" && state.notice === "resent"
                  ? t("resent")
                  : t("codeSentTo", { email: state.step === "code" ? state.email : email })}
              </p>
              <label className="flex flex-col gap-2">
                <span className="caps text-ink-2">{t("codeLabel")}</span>
                <input
                  key={state.step === "code" ? state.email : undefined}
                  className="input text-center font-mono text-2xl tracking-[0.4em]"
                  name="code"
                  ref={codeRef}
                  required
                  autoComplete="one-time-code"
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  aria-invalid={error === "invalid_code" || undefined}
                  aria-describedby={message ? errorId : undefined}
                />
              </label>
              <button type="submit" name="intent" value="verify" disabled={pending} className={primaryButton}>
                {pending ? t("verifying") : t("verify")}
              </button>
              <div className="flex flex-wrap justify-between gap-3">
                <button type="button" onClick={() => setEditingEmail(true)} className={linkButton}>
                  {t("changeEmail")}
                </button>
                <button type="submit" name="intent" value="resend" formNoValidate disabled={pending} className={linkButton}>
                  {t("resend")}
                </button>
              </div>
            </>
          )}
        </form>

        <p className="text-xs text-ink-2">{t("staySignedIn")}</p>
      </div>
    </dialog>
  );
}
