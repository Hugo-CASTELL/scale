import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { TdeeCalculator } from "@/components/tdee/TdeeCalculator";
import { getPinStatus } from "@/lib/goals/data";
import { routing } from "@/i18n/routing";

type Locale = (typeof routing.locales)[number];

export async function generateMetadata({ params }: PageProps<"/[locale]/tdee">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: "Metadata" });
  return {
    title: t("tdeeTitle"),
    description: t("tdeeDescription"),
    alternates: {
      languages: Object.fromEntries(routing.locales.map((l) => [l, `/${l}/tdee`])),
    },
  };
}

export default async function TdeePage({ params }: PageProps<"/[locale]/tdee">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const t = await getTranslations("Tdee");
  // Not awaited: the session read streams to the pin control behind its own <Suspense>,
  // so the calculator itself stays in the static shell.
  const pinStatus = getPinStatus();
  return (
    <TdeeCalculator
      pinStatus={pinStatus}
      header={
        <header className="pt-10 pb-12 sm:pt-16 sm:pb-16">
          <p className="caps text-ink-2">{t("eyebrow")}</p>
          <h1 className="mt-4 font-display text-[clamp(2.75rem,6vw,5rem)] leading-[0.95] font-semibold tracking-[-0.045em]">{t("title")}</h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-ink-2 sm:text-xl">{t("intro")}</p>
        </header>
      }
      footer={<p className="mt-12 max-w-2xl border-t border-line pt-6 text-sm leading-relaxed text-ink-2">{t("disclaimer")}</p>}
    />
  );
}
