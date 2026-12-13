import { getTranslations } from "next-intl/server";
import { getCurrentUser } from "@/lib/auth/dal";
import { getMyGoals } from "@/lib/goals/data";
import { Link } from "@/i18n/navigation";
import { getMyWeights } from "@/lib/weights/data";
import type { GoalPeriodInput } from "@/lib/weights/trend";
import { DashboardSection } from "../DashboardSection";
import { WeightBoard } from "./WeightBoard";

const SECTION_ID = "weight";

/**
 * Dashboard widget: follow the weight trend against the calorie goals in force at the time,
 * with a shortcut to the quick log page to log a weigh-in. Only for a signed-in user.
 */
export async function WeightSection() {
  const [user, weights, goals] = await Promise.all([getCurrentUser(), getMyWeights(), getMyGoals()]);
  if (!user || !weights || !goals) return null;
  const t = await getTranslations("Dashboard.weight");
  // After the session read, so this runs per request ("today" for the chart).
  const now = new Date().toISOString();

  const all = [...(goals.current ? [goals.current] : []), ...goals.previous];
  const periods: GoalPeriodInput[] = all.map(({ id, kcal, goalPreset, ratePct, pinnedAt, replacedAt }) => ({
    id,
    kcal,
    goalPreset,
    ratePct,
    pinnedAt,
    replacedAt,
  }));
  // The unit set in the account; before one is set, the way the user last entered a weight, else like their goal.
  const unit = user.unit ?? weights.at(-1)?.unit ?? goals.current?.unit ?? "metric";

  return (
    <DashboardSection
      id={SECTION_ID}
      title={t("heading")}
      actions={
        <Link href={{ pathname: "/diary", query: { weight: "new" } }} className="focus-ring inline-flex min-h-10 items-center gap-2 rounded-full border border-line px-4 text-sm font-medium hover:border-ink">
          <span aria-hidden="true">+</span>
          {t("logLink")}
        </Link>
      }
    >
      <WeightBoard
        weights={weights}
        goals={periods}
        currentRatePct={goals.current?.ratePct ?? null}
        unit={unit}
        now={now}
        focusId={`${SECTION_ID}-heading`}
      />
    </DashboardSection>
  );
}
