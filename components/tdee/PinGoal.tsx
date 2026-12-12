"use client";

import { useTranslations } from "next-intl";
import { use, useActionState } from "react";
import { SignInDialog } from "@/components/auth/SignInDialog";
import { Link } from "@/i18n/navigation";
import { pinGoalAction, type PinGoalState } from "@/lib/goals/actions";
import type { PinStatus } from "@/lib/goals/data";
import type { TdeeState } from "@/lib/tdee/state";
import { useNumberFormat } from "./useNumberFormat";

const subtleLink = "focus-ring rounded text-sm text-panel-ink-2 underline decoration-panel-line underline-offset-4 hover:text-panel-ink hover:decoration-panel-ink";

/**
 * Discreet control under the daily target: pins it as the user's goal (signed in) or invites to
 * sign in. `status` comes from the server unresolved, so this must render inside <Suspense>.
 */
export function PinGoal({ status, state, target }: { status: Promise<PinStatus>; state: TdeeState; target: number }) {
  const s = use(status);
  if (!s.signedIn) return <SignedOut providers={s.providers} />;
  return <SignedIn currentKcal={s.currentKcal} state={state} target={target} />;
}

function SignedOut({ providers }: { providers: { google: boolean; apple: boolean } }) {
  const t = useTranslations("Tdee.pin");
  return (
    // A <div>, not a <p>: SignInDialog renders a <dialog> with a <form>, which can't sit in a <p>.
    <div className="mt-3 flex items-center gap-2">
      <PinIcon className="text-panel-ink-2" />
      <SignInDialog providers={providers} label={t("signInToPin")} triggerClassName={subtleLink} />
    </div>
  );
}

function SignedIn({ currentKcal, state, target }: { currentKcal: number | null; state: TdeeState; target: number }) {
  const t = useTranslations("Tdee.pin");
  const n = useNumberFormat();
  const [result, action, pending] = useActionState<PinGoalState, FormData>(pinGoalAction, { status: "idle" });
  const rounded = Math.round(target);
  const isPinned = currentKcal === rounded;

  return (
    <div className="mt-3">
      {isPinned ? (
        <p className="flex min-h-10 flex-wrap items-center gap-x-2 text-sm text-panel-ink-2">
          <PinIcon className="text-panel-warm" filled />
          <span className="text-panel-ink">{t("pinned")}</span>
          <span aria-hidden="true">·</span>
          <Link href="/dashboard" className={subtleLink}>
            {t("viewDashboard")}
          </Link>
        </p>
      ) : (
        <form action={action} className="flex min-h-10 flex-wrap items-center gap-x-3 gap-y-1">
          <input type="hidden" name="state" value={JSON.stringify(state)} />
          <button
            type="submit"
            disabled={pending}
            className="focus-ring inline-flex min-h-10 items-center gap-2 rounded-full border border-panel-line px-4 text-sm font-medium text-panel-ink transition-colors hover:border-panel-ink-2 disabled:opacity-60"
          >
            <PinIcon />
            {pending ? t("pinning") : t("pin")}
          </button>
          {currentKcal !== null && <span className="text-xs text-panel-ink-2 tabular-nums">{t("current", { kcal: n.kcal(currentKcal) })}</span>}
        </form>
      )}

      <p role="status" className="sr-only">
        {result.status === "pinned" ? t("pinnedStatus", { kcal: n.kcal(result.kcal) }) : ""}
      </p>
      <div role="alert">
        {result.status === "error" && !pending && <p className="mt-2 text-sm text-panel-warm">{t(`errors.${result.error}`)}</p>}
      </div>
    </div>
  );
}

function PinIcon({ className = "", filled = false }: { className?: string; filled?: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className={`size-4 flex-none ${className}`} fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round">
      <path d="M6 1.75h4l-.5 4 2.25 2.5H4.25L6.5 5.75z" />
      <path d="M8 8.25v6" fill="none" />
    </svg>
  );
}
