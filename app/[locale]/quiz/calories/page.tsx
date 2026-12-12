import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { CalorieQuiz, type CalorieQuizStatus } from "@/components/quiz/CalorieQuiz";
import { QuizFallback } from "@/components/quiz/QuizShell";
import { getSession } from "@/lib/auth/dal";
import { enabledProviders } from "@/lib/auth/env";
import { routing, type Locale } from "@/i18n/routing";

export async function generateMetadata({ params }: PageProps<"/[locale]/quiz/calories">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: "Metadata" });
  return {
    title: t("calorieQuizTitle"),
    description: t("calorieQuizDescription"),
    alternates: {
      languages: Object.fromEntries(routing.locales.map((l) => [l, `/${l}/quiz/calories`])),
    },
  };
}

/** Cookie-only session check (no database): enough to send signed-in users home. */
async function quizStatus(): Promise<CalorieQuizStatus> {
  const session = await getSession();
  return { signedIn: session !== null, providers: enabledProviders() };
}

export default async function CalorieQuizPage({ params }: PageProps<"/[locale]/quiz/calories">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  return (
    // Not awaited: the session read streams in behind the boundary.
    <Suspense fallback={<QuizFallback />}>
      <CalorieQuiz status={quizStatus()} />
    </Suspense>
  );
}
