import type { GoalDirection } from "@/lib/weights/trend";

/** Tailwind classes of each goal direction's color (the CSS variables live in globals.css). */
export const DIRECTION_BG: Record<GoalDirection, string> = {
  cut: "bg-goal-cut",
  maintain: "bg-goal-maintain",
  bulk: "bg-goal-bulk",
};

/** The same colors, for SVG fills. */
export const DIRECTION_VAR: Record<GoalDirection, string> = {
  cut: "var(--goal-cut)",
  maintain: "var(--goal-maintain)",
  bulk: "var(--goal-bulk)",
};

/** Order of the legend: from losing to gaining. */
export const DIRECTION_ORDER: GoalDirection[] = ["cut", "maintain", "bulk"];
