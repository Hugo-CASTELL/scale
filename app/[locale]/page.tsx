import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

export async function generateMetadata({ params }: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: "Metadata" });
  return { title: t("homeTitle"), description: t("homeDescription") };
}

export default async function Home({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const t = await getTranslations("Home");
  return (
    <div className="pt-16 sm:pt-24">
      <h1 className="font-display text-[clamp(3rem,9vw,7rem)] leading-[0.9] font-semibold tracking-[-0.05em]">
        {t("title")}
        <span className="text-accent">.</span>
      </h1>
      <p className="mt-6 max-w-xl text-xl text-ink-2">{t("intro")}</p>
      <p className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-4">
        <Link
          href="/tdee"
          className="focus-ring inline-flex min-h-12 items-center gap-3 rounded-full bg-ink px-6 font-medium text-paper transition-transform hover:-translate-y-0.5"
        >
          {t("tdeeLink")}
          <span aria-hidden="true">→</span>
        </Link>
        <Link href="/macros" className="focus-ring inline-flex min-h-12 items-center gap-3 rounded-full border border-line px-6 font-medium transition-colors hover:border-ink">
          {t("macrosLink")}
          <span aria-hidden="true">→</span>
        </Link>
      </p>
    </div>
  );
}
