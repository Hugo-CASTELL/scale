import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getMyGoals } from "@/lib/goals/data";
import { DashboardSection } from "../DashboardSection";
import { GoalsBoard } from "./GoalsBoard";

const SECTION_ID = "calorie-goal";

/** Dashboard widget: the pinned calorie goal and its history. Only for a signed-in user. */
export async function GoalsSection() {
  const goals = await getMyGoals();
  if (!goals) return null;
  const t = await getTranslations("Dashboard.goals");
  const hasGoals = goals.current !== null || goals.previous.length > 0;
  // After the session read, so this runs per request (needed for "active for n days").
  const now = new Date().toISOString();

  return (
    <DashboardSection
      id={SECTION_ID}
      title={t("heading")}
      actions={
        hasGoals && (
          <Link href="/tdee" className="focus-ring inline-flex min-h-10 items-center gap-2 rounded-full border border-line px-4 text-sm font-medium hover:border-ink">
            {t("recalculate")}
            <span aria-hidden="true">→</span>
          </Link>
        )
      }
    >
      {hasGoals ? (
        <GoalsBoard goals={goals} now={now} focusId={`${SECTION_ID}-heading`} />
      ) : (
        <div className="rounded-[24px] border border-dashed border-line p-6 sm:p-8">
          <h3 className="font-display text-2xl font-semibold tracking-[-0.03em]">{t("empty.title")}</h3>
          <p className="mt-2 max-w-xl text-ink-2">{t("empty.body")}</p>
          <p className="mt-6">
            <Link
              href="/tdee"
              className="focus-ring inline-flex min-h-12 items-center gap-3 rounded-full bg-ink px-6 font-medium text-paper transition-transform hover:-translate-y-0.5 motion-reduce:hover:translate-y-0"
            >
              {t("empty.cta")}
              <span aria-hidden="true">→</span>
            </Link>
          </p>
        </div>
      )}
    </DashboardSection>
  );
}
