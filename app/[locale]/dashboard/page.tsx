import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { DashboardContent } from "@/components/dashboard/DashboardContent";
import { DashboardSectionSkeleton } from "@/components/dashboard/DashboardSection";
import { routing } from "@/i18n/routing";

type Locale = (typeof routing.locales)[number];

export async function generateMetadata({ params }: PageProps<"/[locale]/dashboard">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: "Metadata" });
  return {
    title: t("dashboardTitle"),
    description: t("dashboardDescription"),
    // Private page: nothing to index.
    robots: { index: false, follow: false },
  };
}

/** The header is static; everything that depends on the session streams in below it. */
export default async function DashboardPage({ params }: PageProps<"/[locale]/dashboard">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const t = await getTranslations("Dashboard");
  return (
    <div className="pb-8">
      <header className="pt-10 pb-10 sm:pt-16 sm:pb-12">
        <p className="caps text-ink-2">{t("eyebrow")}</p>
        <h1 className="mt-4 font-display text-[clamp(2.75rem,6vw,5rem)] leading-[0.95] font-semibold tracking-[-0.045em]">
          {t("title")}
          <span className="text-accent">.</span>
        </h1>
        <p className="mt-6 max-w-2xl text-lg leading-relaxed text-ink-2 sm:text-xl">{t("intro")}</p>
      </header>
      <Suspense fallback={<DashboardSectionSkeleton label={t("loading")} />}>
        <DashboardContent />
      </Suspense>
    </div>
  );
}
