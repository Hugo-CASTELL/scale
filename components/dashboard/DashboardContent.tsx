import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { SignInRequired } from "@/components/auth/SignInRequired";
import { Link } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/auth/dal";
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
  if (!user) return <SignInPrompt />;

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

async function SignInPrompt() {
  const t = await getTranslations("Dashboard.signInRequired");
  return (
    <SignInRequired title={t("title")} body={t("body")} cta={t("cta")}>
      <Link href="/tdee" className="focus-ring rounded text-ink-2 underline underline-offset-4 hover:text-ink">
        {t("calculator")}
      </Link>
    </SignInRequired>
  );
}
