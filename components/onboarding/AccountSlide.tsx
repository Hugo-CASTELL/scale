"use client";

import { useTranslations } from "next-intl";
import { SignInDialog } from "@/components/auth/SignInDialog";
import { Link } from "@/i18n/navigation";

const primary =
  "focus-ring inline-flex min-h-12 w-full items-center justify-center rounded-full bg-ink px-6 font-medium text-paper transition-transform hover:-translate-y-0.5";

/** Last slide: sign in to keep the goal, or carry on with the answers in the calculator. */
export function AccountSlide({ providers, onStartOver }: { providers: { google: boolean; apple: boolean }; onStartOver: () => void }) {
  const t = useTranslations("Start.account");
  const points = t.raw("points") as string[];
  return (
    <div>
      <ul className="grid gap-3">
        {points.map((p) => (
          <li key={p} className="flex items-start gap-3">
            <span aria-hidden="true" className="mt-2 size-2 flex-none rounded-full bg-accent" />
            <span className="font-medium">{p}</span>
          </li>
        ))}
      </ul>
      <div className="mt-10 grid gap-4">
        <SignInDialog providers={providers} label={t("signIn")} triggerClassName={primary} />
        <Link
          href="/tdee"
          className="focus-ring inline-flex min-h-12 w-full items-center justify-center rounded-full border border-line px-6 font-medium transition-colors hover:border-ink"
        >
          {t("continue")}
        </Link>
        <p className="text-center text-sm text-ink-2">{t("continueHint")}</p>
      </div>
      <p className="mt-8 text-center">
        <button type="button" onClick={onStartOver} className="focus-ring rounded text-sm text-ink-2 underline underline-offset-4 hover:text-ink">
          {t("startOver")}
        </button>
      </p>
    </div>
  );
}
