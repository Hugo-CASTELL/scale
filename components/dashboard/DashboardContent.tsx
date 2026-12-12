import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { SignInDialog } from "@/components/auth/SignInDialog";
import { Link } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/auth/dal";
import { enabledProviders } from "@/lib/auth/env";
import { DashboardSectionSkeleton } from "./DashboardSection";
import { GoalsSection } from "./goals/GoalsSection";
import { WeightSection } from "./weight/WeightSection";

/**
 * Everything behind the session. Signed-out visitors get a sign-in prompt and no data; each
 * widget fetches its own data (scoped to the user in the DAL) behind its own boundary.
 */
export async function DashboardContent() {
  const user = await getCurrentUser();
  const t = await getTranslations("Dashboard");
  if (!user) return <SignInRequired />;

  return (
    <div className="grid gap-12">
      <Suspense fallback={<DashboardSectionSkeleton label={t("loading")} />}>
        <WeightSection />
      </Suspense>
      <Suspense fallback={<DashboardSectionSkeleton label={t("loading")} />}>
        <GoalsSection />
      </Suspense>
    </div>
  );
}

async function SignInRequired() {
  const t = await getTranslations("Dashboard.signInRequired");
  return (
    <div className="max-w-2xl rounded-[24px] border border-line p-5 sm:p-7">
      <h2 className="font-display text-2xl font-semibold tracking-[-0.03em]">
        {t("title")}
        <span className="text-accent">.</span>
      </h2>
      <p className="mt-3 text-ink-2">{t("body")}</p>
      <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
        <SignInDialog
          providers={enabledProviders()}
          label={t("cta")}
          triggerClassName="focus-ring inline-flex min-h-10 items-center rounded-full bg-ink px-5 font-medium text-paper"
        />
        <Link href="/tdee" className="focus-ring rounded text-ink-2 underline underline-offset-4 hover:text-ink">
          {t("calculator")}
        </Link>
      </div>
    </div>
  );
}
