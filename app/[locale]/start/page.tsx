import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { Onboarding, OnboardingFallback, type OnboardingStatus } from "@/components/onboarding/Onboarding";
import { getSession } from "@/lib/auth/dal";
import { enabledProviders } from "@/lib/auth/env";
import { routing } from "@/i18n/routing";

type Locale = (typeof routing.locales)[number];

export async function generateMetadata({ params }: PageProps<"/[locale]/start">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: "Metadata" });
  return {
    title: t("startTitle"),
    description: t("startDescription"),
    alternates: {
      languages: Object.fromEntries(routing.locales.map((l) => [l, `/${l}/start`])),
    },
  };
}

/** Cookie-only session check (no database): enough to send signed-in users home. */
async function onboardingStatus(): Promise<OnboardingStatus> {
  const session = await getSession();
  return { signedIn: session !== null, providers: enabledProviders() };
}

export default async function StartPage({ params }: PageProps<"/[locale]/start">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  return (
    // Not awaited: the session read streams in behind the boundary.
    <Suspense fallback={<OnboardingFallback />}>
      <Onboarding status={onboardingStatus()} />
    </Suspense>
  );
}
