import { getTranslations } from "next-intl/server";
import { SignInRequired } from "@/components/auth/SignInRequired";
import { Link } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/auth/dal";
import { getMyGoals } from "@/lib/goals/data";
import { getMyWeights } from "@/lib/weights/data";
import { QuickWeightLog } from "./QuickWeightLog";

/**
 * Behind the session: signed-out visitors get the sign-in prompt. `?date=YYYY-MM-DD` opens the
 * form on that day's weigh-in (the dashboard table's "Edit"); an unknown day falls back to today.
 */
export async function QuickLogContent({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await getCurrentUser();
  const t = await getTranslations("QuickLog");
  if (!user) {
    return <SignInRequired title={t("signInRequired.title")} body={t("signInRequired.body")} cta={t("signInRequired.cta")} />;
  }
  const [weights, goals, { date }] = await Promise.all([getMyWeights(), getMyGoals(), searchParams]);
  if (!weights || !goals) return null;
  // After the session read, so this runs per request ("today" for the form).
  const now = new Date().toISOString();

  // The unit set in the account; before one is set, the way the user last entered a weight, else like their goal.
  const unit = user.unit ?? weights.at(-1)?.unit ?? goals.current?.unit ?? "metric";
  const entry = typeof date === "string" ? weights.find((w) => w.date === date) : undefined;
  const initialEdit = entry
    ? { date: entry.date, weightKg: entry.weightKg, bodyFatPct: entry.bodyFatPct, bodyFatMethod: entry.bodyFatMethod, at: 0 }
    : null;

  return (
    <div className="grid gap-6">
      <QuickWeightLog
        // A new ?date= remounts the form with that weigh-in loaded.
        key={entry?.date ?? "today"}
        weights={weights}
        unit={unit}
        defaultSex={goals.current?.sex ?? goals.previous[0]?.sex ?? "male"}
        now={now}
        initialEdit={initialEdit}
      />
      <p>
        <Link href="/dashboard" className="focus-ring inline-flex items-center gap-2 rounded font-medium underline underline-offset-4 hover:text-accent">
          {t("dashboard")}
          <span aria-hidden="true">→</span>
        </Link>
      </p>
    </div>
  );
}
