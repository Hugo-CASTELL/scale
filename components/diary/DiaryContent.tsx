import { getTranslations } from "next-intl/server";
import { SignInRequired } from "@/components/auth/SignInRequired";
import { getCurrentUser } from "@/lib/auth/dal";
import { getMyDay } from "@/lib/diary/data";
import { isDiaryDay } from "@/lib/diary/day";
import { getUserNow } from "@/lib/diary/today";
import { getMyGoals } from "@/lib/goals/data";
import { getMyWeights } from "@/lib/weights/data";
import { Diary } from "./Diary";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * Behind the session: signed-out visitors get the sign-in prompt. `?date=YYYY-MM-DD` shows that
 * day (today without it); `?weight=new` or `?weight=YYYY-MM-DD` opens the weight sheet (the
 * dashboard's links).
 */
export async function DiaryContent({ searchParams }: { searchParams: SearchParams }) {
  const user = await getCurrentUser();
  const t = await getTranslations("Diary.signInRequired");
  if (!user) return <SignInRequired title={t("title")} body={t("body")} cta={t("cta")} />;

  const [{ date, weight }, now] = await Promise.all([searchParams, getUserNow()]);
  const day = isDiaryDay(date, now.day) ? date : now.day;
  const [entries, goals, weights] = await Promise.all([getMyDay(day), getMyGoals(), getMyWeights()]);
  if (!entries || !goals || !weights) return null;

  // The unit set in the account; before one is set, the way the user last entered a weight, else like their goal.
  const unit = user.unit ?? weights.at(-1)?.unit ?? goals.current?.unit ?? "metric";

  return (
    <Diary
      // A new day starts with its own state (open sheet, slide direction aside).
      day={day}
      today={now.day}
      nowMinute={now.minute}
      timeZone={now.timeZone}
      entries={entries}
      goalKcal={goals.current?.kcal ?? null}
      weights={weights}
      unit={unit}
      defaultSex={goals.current?.sex ?? goals.previous[0]?.sex ?? "male"}
      weightParam={typeof weight === "string" ? weight : null}
    />
  );
}
