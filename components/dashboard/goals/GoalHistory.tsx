"use client";

import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { activeDays, type GoalDTO } from "@/lib/goals/summary";
import { GoalComparison } from "./GoalComparison";
import { useGoalFormat } from "./useGoalFormat";

/** Replaced goals, newest first, each comparable with the current goal and deletable. */
export function GoalHistory({ goals, current, onDelete }: { goals: GoalDTO[]; current: GoalDTO | null; onDelete: (goal: GoalDTO) => void }) {
  const t = useTranslations("Dashboard.goals");
  const headingId = useId();

  return (
    <div className="min-w-0">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h3 id={headingId} className="font-display text-xl font-semibold tracking-[-0.02em]">
          {t("history")}
        </h3>
        {goals.length > 0 && <span className="text-sm text-ink-2 tabular-nums">{t("historyCount", { count: goals.length })}</span>}
      </div>
      {goals.length === 0 ? (
        <p className="rounded-[18px] border border-dashed border-line p-5 text-sm text-ink-2">{t("historyEmpty")}</p>
      ) : (
        <ol aria-labelledby={headingId} className="grid gap-3">
          {goals.map((goal) => (
            <HistoryItem key={goal.id} goal={goal} current={current} onDelete={() => onDelete(goal)} />
          ))}
        </ol>
      )}
    </div>
  );
}

function HistoryItem({ goal, current, onDelete }: { goal: GoalDTO; current: GoalDTO | null; onDelete: () => void }) {
  const t = useTranslations("Dashboard.goals");
  const f = useGoalFormat();
  const panelId = useId();
  const [open, setOpen] = useState(false);
  const from = f.date(goal.pinnedAt);
  const to = goal.replacedAt ? f.date(goal.replacedAt) : "";
  const days = t("days", { count: activeDays(goal.pinnedAt, goal.replacedAt ?? goal.pinnedAt) });

  return (
    <li className="rounded-[18px] border border-line p-4 transition-colors hover:border-ink-2 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <p className="flex items-baseline gap-1.5">
            <span className="font-display text-2xl font-semibold tracking-[-0.03em] tabular-nums">{f.n.kcal(goal.kcal)}</span>
            <span className="text-sm text-ink-2">{t("kcalPerDay")}</span>
          </p>
          <p className="mt-1 text-sm">{f.goal(goal)}</p>
          <p className="mt-0.5 text-sm text-ink-2">
            <span className="sr-only">{t("periodLabel", { from, to })}</span>
            <span aria-hidden="true">
              <time dateTime={goal.pinnedAt}>{from}</time> → {goal.replacedAt && <time dateTime={goal.replacedAt}>{to}</time>}
            </span>
            {" · "}
            {days}
          </p>
        </div>
        {current && <Delta delta={goal.kcal - current.kcal} />}
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {current && (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={panelId}
            aria-label={t("compareLabel", { date: from })}
            onClick={() => setOpen((v) => !v)}
            className="focus-ring inline-flex min-h-10 items-center gap-2 rounded-full border border-line px-4 text-sm font-medium hover:border-ink aria-expanded:border-ink aria-expanded:bg-field"
          >
            {t("compare")}
            <span aria-hidden="true" className={`transition-transform motion-reduce:transition-none ${open ? "rotate-45" : ""}`}>
              +
            </span>
          </button>
        )}
        <button
          type="button"
          onClick={onDelete}
          aria-label={t("deleteLabel", { date: from })}
          className="focus-ring inline-flex min-h-10 items-center rounded-full px-3 text-sm text-ink-2 underline decoration-line underline-offset-4 hover:text-alert hover:decoration-alert"
        >
          {t("delete")}
        </button>
      </div>

      {current && open && <GoalComparison id={panelId} goal={goal} current={current} />}
    </li>
  );
}

/** Signed difference with the current goal; the arrow is decorative, the words carry it. */
function Delta({ delta }: { delta: number }) {
  const t = useTranslations("Dashboard.goals");
  const f = useGoalFormat();
  return (
    <p className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1 text-xs font-medium whitespace-nowrap tabular-nums">
      <span aria-hidden="true" className="text-ink-2">
        {delta > 0 ? "↑" : delta < 0 ? "↓" : "="}
      </span>
      {delta === 0 ? (
        t("sameAsCurrent")
      ) : (
        <>
          {t("vsCurrent", { delta: f.n.signed(delta) })}
          <span className="sr-only"> ({delta > 0 ? t("higher") : t("lower")})</span>
        </>
      )}
    </p>
  );
}
