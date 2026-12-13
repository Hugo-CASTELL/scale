import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { DashboardSectionSkeleton } from "@/components/dashboard/DashboardSection";
import { DiaryContent } from "@/components/diary/DiaryContent";
import type { Locale } from "@/i18n/routing";

export async function generateMetadata({ params }: PageProps<"/[locale]/diary">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: "Metadata" });
  return {
    title: t("diaryTitle"),
    description: t("diaryDescription"),
    // Private page: nothing to index.
    robots: { index: false, follow: false },
  };
}

/** The header is static; the session-dependent day streams in below it. */
export default async function DiaryPage({ params, searchParams }: PageProps<"/[locale]/diary">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const t = await getTranslations("Diary");
  return (
    <div className="mx-auto max-w-3xl pb-8">
      <header className="pt-8 pb-6 sm:pt-12 sm:pb-8">
        <p className="caps text-ink-2">{t("eyebrow")}</p>
        <h1 className="mt-3 font-display text-[clamp(2.5rem,5vw,3.75rem)] leading-[0.95] font-semibold tracking-[-0.045em]">
          {t("title")}
          <span className="text-accent">.</span>
        </h1>
      </header>
      <Suspense fallback={<DashboardSectionSkeleton label={t("loading")} />}>
        {/* searchParams and the session are read inside the boundary, so the header stays static. */}
        <DiaryContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
