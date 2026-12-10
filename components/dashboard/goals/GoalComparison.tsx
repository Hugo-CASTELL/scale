"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { compareGoal, type GoalDTO } from "@/lib/goals/summary";
import { useGoalFormat } from "./useGoalFormat";

/** Side-by-side figures of a previous goal and the current one. */
export function GoalComparison({ id, goal, current }: { id: string; goal: GoalDTO; current: GoalDTO }) {
  const t = useTranslations("Dashboard.goals");
  const f = useGoalFormat();
  const d = compareGoal(goal, current);
  const same = (
    <span className="text-ink-2">
      <span aria-hidden="true">=</span>
      <span className="sr-only">{t("sameAsCurrent")}</span>
    </span>
  );

  const rows: { label: string; mine: string; theirs: string; delta: ReactNode }[] = [
    { label: t("target"), mine: f.n.kcal(goal.kcal), theirs: f.n.kcal(current.kcal), delta: d.kcal ? f.n.signed(d.kcal) : same },
    { label: t("maintenance"), mine: f.n.kcal(goal.maintenance), theirs: f.n.kcal(current.maintenance), delta: d.maintenance ? f.n.signed(d.maintenance) : same },
    { label: t("bmr"), mine: f.n.kcal(goal.bmr), theirs: f.n.kcal(current.bmr), delta: d.bmr ? f.n.signed(d.bmr) : same },
    { label: t("weight"), mine: f.weight(goal), theirs: f.weight(current), delta: d.weightKg ? f.weightDelta(current, d.weightKg) : same },
    { label: t("goal"), mine: f.goal(goal), theirs: f.goal(current), delta: null },
    { label: t("activity"), mine: f.activity(goal), theirs: f.activity(current), delta: null },
  ];

  return (
    <div id={id} className="mt-4 overflow-x-auto rounded-[14px] border border-line">
      <table className="w-full text-sm tabular-nums">
        <caption className="sr-only">{t("comparison.caption", { date: f.date(goal.pinnedAt) })}</caption>
        <thead>
          <tr className="text-ink-2">
            <th scope="col" className="caps px-3 py-2 text-left font-medium">
              {t("comparison.metric")}
            </th>
            <th scope="col" className="caps px-3 py-2 text-right font-medium">
              {t("comparison.thisGoal")}
            </th>
            <th scope="col" className="caps px-3 py-2 text-right font-medium">
              <span aria-hidden="true" className="mr-1.5 inline-block size-1.5 rounded-full bg-warm align-middle" />
              {t("comparison.current")}
            </th>
            <th scope="col" className="caps px-3 py-2 text-right font-medium">
              {t("comparison.difference")}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label} className="border-t border-line">
              <th scope="row" className="px-3 py-2 text-left font-normal text-ink-2">
                {row.label}
              </th>
              <td className="px-3 py-2 text-right font-medium whitespace-nowrap">{row.mine}</td>
              <td className="px-3 py-2 text-right whitespace-nowrap">{row.theirs}</td>
              <td className="px-3 py-2 text-right whitespace-nowrap">{row.delta ?? <span className="text-ink-2">—</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
