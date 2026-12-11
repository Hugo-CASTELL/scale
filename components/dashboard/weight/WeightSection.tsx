import { getTranslations } from "next-intl/server";
import { getMyGoals } from "@/lib/goals/data";
import { getMyWeights } from "@/lib/weights/data";
import type { GoalPeriodInput } from "@/lib/weights/trend";
import { DashboardSection } from "../DashboardSection";
import { WeightBoard } from "./WeightBoard";

const SECTION_ID = "weight";

/**
 * Dashboard widget: log the weight of the day, and follow the trend against the calorie goals
 * in force at the time. Only for a signed-in user.
 */
export async function WeightSection() {
  const [weights, goals] = await Promise.all([getMyWeights(), getMyGoals()]);
  if (!weights || !goals) return null;
  const t = await getTranslations("Dashboard.weight");
  // After the session read, so this runs per request ("today" for the form and the chart).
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
  // Show weights the way the user last entered one, else like their goal.
  const unit = weights.at(-1)?.unit ?? goals.current?.unit ?? "metric";

  return (
    <DashboardSection id={SECTION_ID} title={t("heading")}>
      <WeightBoard
        weights={weights}
        goals={periods}
        currentRatePct={goals.current?.ratePct ?? null}
        defaultUnit={unit}
        defaultSex={goals.current?.sex ?? goals.previous[0]?.sex ?? "male"}
        now={now}
        focusId={`${SECTION_ID}-heading`}
      />
    </DashboardSection>
  );
}
