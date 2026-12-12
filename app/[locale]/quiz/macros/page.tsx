import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { MacroQuiz } from "@/components/quiz/MacroQuiz";
import { routing, type Locale } from "@/i18n/routing";

export async function generateMetadata({ params }: PageProps<"/[locale]/quiz/macros">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: "Metadata" });
  return {
    title: t("macroQuizTitle"),
    description: t("macroQuizDescription"),
    alternates: {
      languages: Object.fromEntries(routing.locales.map((l) => [l, `/${l}/quiz/macros`])),
    },
  };
}

/** Open to everyone, with no session read: the whole quiz is in the static shell. */
export default async function MacroQuizPage({ params }: PageProps<"/[locale]/quiz/macros">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  return <MacroQuiz />;
}
