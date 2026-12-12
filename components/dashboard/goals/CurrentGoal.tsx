"use client";

import { useTranslations } from "next-intl";
import { useId } from "react";
import { activeDays, type GoalDTO } from "@/lib/goals/summary";
import { useGoalFormat } from "./useGoalFormat";

/** The current goal, in the same contrast panel as the calculator's results. */
export function CurrentGoal({ goal, now, onDelete }: { goal: GoalDTO; now: string; onDelete: () => void }) {
  const t = useTranslations("Dashboard.goals");
  const f = useGoalFormat();
  const headingId = useId();
  const date = f.date(goal.pinnedAt);

  return (
    <article
      aria-labelledby={headingId}
      className="rounded-[24px] bg-panel p-5 text-panel-ink shadow-[0_24px_60px_-30px_var(--panel-shadow)] sm:p-6 lg:self-start"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 id={headingId} className="caps flex items-center gap-2 text-panel-ink-2">
          <span aria-hidden="true" className="size-1.5 rounded-full bg-warm" />
          {t("current")}
        </h3>
        <span className="rounded-full border border-panel-line px-3 py-1 text-xs font-medium tabular-nums">{f.goal(goal)}</span>
      </div>

      <p className="mt-6 flex items-baseline gap-2">
        <span className="font-display text-[clamp(3.5rem,6vw,4.75rem)] leading-none font-semibold tracking-[-0.045em] tabular-nums">
          {f.n.kcal(goal.kcal)}
        </span>
        <span className="text-panel-ink-2">{t("kcalPerDay")}</span>
      </p>
      <div aria-hidden="true" className="mt-4 h-0.5 w-full rounded-full bg-linear-to-r from-warm via-warm to-accent" />

      <dl className="mt-5 grid grid-cols-2 gap-4">
        <Figure label={t("maintenance")} value={f.n.kcal(goal.maintenance)} />
        <Figure label={t("bmr")} value={f.n.kcal(goal.bmr)} />
        <Figure label={t("weight")} value={f.weight(goal)} />
        <Figure label={t("activity")} value={f.activity(goal)} />
      </dl>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-panel-line pt-4 text-sm text-panel-ink-2">
        <p>
          {t.rich("pinnedOn", { date, time: (chunks) => <time dateTime={goal.pinnedAt}>{chunks}</time> })}
          <span aria-hidden="true"> · </span>
          <span className="sr-only">. </span>
          {t("activeFor", { days: t("days", { count: activeDays(goal.pinnedAt, now) }) })}
        </p>
        <button
          type="button"
          onClick={onDelete}
          aria-label={t("deleteLabel", { date })}
          className="focus-ring -mx-2 inline-flex min-h-10 items-center rounded-full px-2 text-panel-ink-2 underline decoration-panel-line underline-offset-4 hover:text-panel-ink hover:decoration-panel-ink"
        >
          {t("delete")}
        </button>
      </div>
    </article>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="caps text-panel-ink-2">{label}</dt>
      <dd className="mt-1 font-display text-2xl font-semibold tracking-[-0.02em] tabular-nums">{value}</dd>
    </div>
  );
}
