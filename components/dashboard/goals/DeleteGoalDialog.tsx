"use client";

import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { deleteGoalAction } from "@/lib/goals/actions";
import type { GoalDTO } from "@/lib/goals/summary";
import { useGoalFormat } from "./useGoalFormat";

export interface DeleteTarget {
  goal: GoalDTO;
  isCurrent: boolean;
  /** No other goal would be left. */
  isLast: boolean;
}

/**
 * Confirmation before deleting a goal. Focus starts on Cancel (the safe choice); Escape or
 * Cancel closes it. `onDone` gets the deleted goal, or null when the deletion was abandoned.
 */
export function DeleteGoalDialog({ target, onDone }: { target: DeleteTarget | null; onDone: (deleted: GoalDTO | null) => void }) {
  const t = useTranslations("Dashboard.goals");
  const f = useGoalFormat();
  const ref = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const bodyId = useId();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<"unauthenticated" | "not_found" | null>(null);
  const deleted = useRef<GoalDTO | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (target && !dialog.open) {
      deleted.current = null;
      dialog.showModal();
      cancelRef.current?.focus(); // Start on the safe choice.
    } else if (!target && dialog.open) {
      dialog.close();
    }
  }, [target]);

  function confirm() {
    if (!target) return;
    setError(null);
    startTransition(async () => {
      const result = await deleteGoalAction(target.goal.id);
      if (result.ok) {
        deleted.current = target.goal;
        ref.current?.close();
      } else {
        setError(result.error);
      }
    });
  }

  const date = target ? f.date(target.goal.pinnedAt) : "";

  return (
    <dialog
      ref={ref}
      role="alertdialog"
      aria-labelledby={titleId}
      aria-describedby={bodyId}
      onCancel={(event) => pending && event.preventDefault()}
      onClose={() => {
        setError(null);
        onDone(deleted.current);
      }}
      className="m-auto w-[min(100%-2rem,28rem)] rounded-[28px] border border-line bg-paper p-0 text-ink backdrop:bg-ink/40 backdrop:backdrop-blur-sm"
    >
      {target && (
        <div className="flex flex-col gap-5 p-6 sm:p-8">
          <h2 id={titleId} className="font-display text-2xl font-semibold tracking-[-0.03em]">
            {t("confirm.title")}
          </h2>
          <div id={bodyId} className="flex flex-col gap-3 text-sm text-ink-2">
            <p>{t("confirm.body", { kcal: f.n.kcal(target.goal.kcal), date })}</p>
            {target.isCurrent && <p className="text-ink">{target.isLast ? t("confirm.currentNoteLast") : t("confirm.currentNote")}</p>}
          </div>
          {error && (
            <p role="alert" className="rounded-2xl bg-alert-soft px-4 py-3 text-sm text-alert">
              {t(`errors.${error}`)}
            </p>
          )}
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              ref={cancelRef}
              type="button"
              disabled={pending}
              onClick={() => ref.current?.close()}
              className="focus-ring inline-flex min-h-10 items-center justify-center rounded-full border border-line px-5 font-medium hover:border-ink disabled:opacity-60"
            >
              {t("confirm.cancel")}
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={confirm}
              className="focus-ring inline-flex min-h-10 items-center justify-center rounded-full bg-alert px-5 font-medium text-paper transition-opacity disabled:opacity-60"
            >
              {pending ? t("confirm.deleting") : t("confirm.confirm")}
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
