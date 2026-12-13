import type { Metadata } from "next";
import { getLocale, getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { SignInRequired } from "@/components/auth/SignInRequired";
import { DashboardSectionSkeleton } from "@/components/dashboard/DashboardSection";
import { FoodLogger } from "@/components/diary/FoodLogger";
import type { Locale } from "@/i18n/routing";
import { getCurrentUser } from "@/lib/auth/dal";
import { isDiaryDay, minuteToTime, timeToMinute } from "@/lib/diary/day";
import { getUserNow } from "@/lib/diary/today";
import { getRecentFoods } from "@/lib/foods/data";

export async function generateMetadata({ params }: PageProps<"/[locale]/diary/add">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: "Diary.logger" });
  return { title: t("title"), robots: { index: false, follow: false } };
}

/**
 * The food logger, in place of the diary (its own page, so the back gesture returns to the day).
 * `?date=` and `?time=` set when the food goes, now by default.
 */
export default async function LogFoodPage({ params, searchParams }: PageProps<"/[locale]/diary/add">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const t = await getTranslations("Diary");
  return (
    <div className="mx-auto max-w-3xl pb-8">
      <Suspense fallback={<div className="pt-10"><DashboardSectionSkeleton label={t("loading")} /></div>}>
        <LoggerContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function LoggerContent({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await getCurrentUser();
  const t = await getTranslations("Diary.signInRequired");
  if (!user) {
    return (
      <div className="pt-10">
        <SignInRequired title={t("title")} body={t("body")} cta={t("cta")} />
      </div>
    );
  }
  const [{ date, time }, now, recent] = await Promise.all([searchParams, getUserNow(), getRecentFoods(user.id, await getLocale())]);
  const minute = timeToMinute(time) ?? now.minute;
  return <FoodLogger recent={recent} today={now.day} defaultDate={isDiaryDay(date, now.day) ? date : now.day} defaultTime={minuteToTime(minute)} timeZone={now.timeZone} />;
}
