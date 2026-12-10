"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import type { MyGoals } from "@/lib/goals/data";
import type { GoalDTO } from "@/lib/goals/summary";
import { CurrentGoal } from "./CurrentGoal";
import { DeleteGoalDialog, type DeleteTarget } from "./DeleteGoalDialog";
import { GoalHistory } from "./GoalHistory";
import { useGoalFormat } from "./useGoalFormat";

/**
 * Current goal and history side by side, sharing one confirmation dialog. After a deletion the
 * removed row's button is gone, so focus moves to the section heading (`focusId`) and a status
 * message says what happened.
 */
export function GoalsBoard({ goals, now, focusId }: { goals: MyGoals; now: string; focusId: string }) {
  const t = useTranslations("Dashboard.goals");
  const f = useGoalFormat();
  const [target, setTarget] = useState<DeleteTarget | null>(null);
  const [message, setMessage] = useState("");
  const { current, previous } = goals;

  const ask = (goal: GoalDTO) => {
    setMessage("");
    const isCurrent = goal.id === current?.id;
    setTarget({ goal, isCurrent, isLast: isCurrent && previous.length === 0 });
  };

  const done = (deleted: GoalDTO | null) => {
    setTarget(null);
    if (!deleted) return; // Cancelled: the dialog returns focus to the button that opened it.
    setMessage(t("deleted", { date: f.date(deleted.pinnedAt) }));
    requestAnimationFrame(() => document.getElementById(focusId)?.focus());
  };

  return (
    <>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:gap-10">
        {current && <CurrentGoal goal={current} now={now} onDelete={() => ask(current)} />}
        <GoalHistory goals={previous} current={current} onDelete={ask} />
      </div>
      <p role="status" className="sr-only">
        {message}
      </p>
      <DeleteGoalDialog target={target} onDone={done} />
    </>
  );
}
