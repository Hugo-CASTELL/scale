import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { MacroCalculator } from "@/components/macros/MacroCalculator";
import { routing, type Locale } from "@/i18n/routing";

export async function generateMetadata({ params }: PageProps<"/[locale]/macros">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: "Metadata" });
  return {
    title: t("macrosTitle"),
    description: t("macrosDescription"),
    alternates: {
      languages: Object.fromEntries(routing.locales.map((l) => [l, `/${l}/macros`])),
    },
  };
}

export default async function MacrosPage({ params }: PageProps<"/[locale]/macros">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const t = await getTranslations("Macros");
  return (
    <MacroCalculator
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
