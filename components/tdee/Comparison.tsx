"use client";

import { useTranslations } from "next-intl";
import { Fragment } from "react";
import { addSlot, disableCompare, enableCompare, MAX_SLOTS, removeSlot, selectSlot, type CompareState, type SlotId } from "@/lib/tdee/compare";
import type { Computation } from "@/lib/tdee/compute";
import type { TdeeState } from "@/lib/tdee/state";
import { Checkbox } from "./fields";
import type { useCompareState } from "./useTdeeState";
import { useNumberFormat } from "./useNumberFormat";

export interface SlotView {
  id: SlotId;
  state: TdeeState;
  comp: Computation;
}

/** Daily target of a computation, or null while the form is incomplete. */
export function targetOf(comp: Computation): number | null {
  return comp.bmr !== null && comp.maintenance !== null ? comp.maintenance + comp.adjustment : null;
}

type Change = ReturnType<typeof useCompareState>[1];

/** Toggle plus the list of saved states; the active one is the state the form is editing. */
export function Comparison({ compare, change, slots }: { compare: CompareState; change: Change; slots: SlotView[] }) {
  const t = useTranslations("Tdee.compare");
  const n = useNumberFormat();
  const active = slots.find((s) => s.id === compare.activeId);
  const activeTarget = active ? targetOf(active.comp) : null;

  return (
    <div className="mt-6 border-t border-panel-line pt-4">
      <Checkbox
        tone="panel"
        label={t("toggle")}
        checked={compare.enabled}
        onChange={(on) => change((c, current) => (on ? enableCompare(c, current) : disableCompare(c, current)))}
        info={t("info", { max: MAX_SLOTS })}
      />

      <p role="status" className="sr-only">
        {compare.enabled && compare.activeId ? t("editing", { id: compare.activeId }) : ""}
      </p>

      {compare.enabled && (
        <div className="mt-4">
          <ul className="grid gap-1.5" aria-label={t("legend")}>
            {slots.map((slot) => {
              const isActive = slot.id === compare.activeId;
              const target = targetOf(slot.comp);
              const delta = !isActive && target !== null && activeTarget !== null ? target - activeTarget : null;
              return (
                <li
                  key={slot.id}
                  className={`flex items-stretch rounded-[14px] border transition-colors ${
                    isActive ? "border-panel-ink/60 bg-panel-ink/8" : "border-panel-line hover:border-panel-ink-2"
                  }`}
                >
                  <button
                    type="button"
                    aria-current={isActive ? "true" : undefined}
                    onClick={() => change((c, current) => selectSlot(c, current, slot.id))}
                    className="focus-ring flex min-w-0 flex-1 items-center gap-3 rounded-[13px] py-2.5 pr-2 pl-3 text-left"
                  >
                    <span
                      aria-hidden="true"
                      className={`grid size-7 flex-none place-items-center rounded-full font-display text-sm font-semibold ${
                        isActive ? "bg-warm text-[#161514]" : "border border-panel-line text-panel-ink"
                      }`}
                    >
                      {slot.id}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium">
                        {t("state", { id: slot.id })}
                        {isActive && <span className="ml-2 text-xs font-normal text-panel-warm">{t("editingShort")}</span>}
                      </span>
                      <SlotMeta state={slot.state} comp={slot.comp} />
                    </span>
                    <span className="text-right tabular-nums">
                      <span className="block font-display text-lg leading-tight font-semibold">
                        {target !== null ? n.kcal(target) : <span className="text-panel-ink-2/60">—</span>}
                      </span>
                      {delta !== null && (
                        <span className={`block text-xs ${delta === 0 ? "text-panel-ink-2" : "text-panel-ink"}`}>
                          {delta === 0 ? t("same", { id: compare.activeId! }) : t("vs", { delta: n.signed(delta), id: compare.activeId! })}
                        </span>
                      )}
                    </span>
                  </button>
                  {slots.length > 1 && (
                    <button
                      type="button"
                      aria-label={t("delete", { id: slot.id })}
                      title={t("delete", { id: slot.id })}
                      onClick={() => change((c, current) => removeSlot(c, current, slot.id))}
                      className="focus-ring grid w-9 flex-none place-items-center rounded-r-[13px] text-panel-ink-2 hover:text-panel-ink"
                    >
                      <span aria-hidden="true" className="text-lg leading-none">
                        ×
                      </span>
                    </button>
                  )}
                </li>
              );
            })}
          </ul>

          <div className="mt-3 flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={slots.length >= MAX_SLOTS}
              onClick={() => change(addSlot)}
              className="focus-ring rounded-full border border-panel-ink-2 px-4 py-1.5 text-sm font-medium hover:border-panel-ink disabled:cursor-not-allowed disabled:opacity-40"
            >
              <span aria-hidden="true">+ </span>
              {t("add", { id: compare.activeId ?? "A" })}
            </button>
            <span className="text-xs text-panel-ink-2 tabular-nums">{t("count", { count: slots.length, max: MAX_SLOTS })}</span>
          </div>
        </div>
      )}
    </div>
  );
}

/** One line telling states apart: weight, activity and goal. */
function SlotMeta({ state, comp }: { state: TdeeState; comp: Computation }) {
  const t = useTranslations("Tdee");
  const n = useNumberFormat();
  const parts: string[] = [];
  if (comp.body) {
    parts.push(state.unit === "metric" ? `${n.dec(comp.body.kg)} ${t("units.kg")}` : `${state.weight.trim()} ${t("units.lb")}`);
  }
  parts.push(
    state.mode === "quick"
      ? t(`activity.quick.levels.${comp.quickLevel ?? state.level}.label`)
      : t(`activity.modes.${state.mode}.tab`),
  );
  const goal = t(`goal.presets.${state.goalPreset}`);
  parts.push(comp.ratePct === 0 ? goal : `${goal} ${t("results.perWeek", { rate: n.signedDec(comp.ratePct, 2) })}`);
  if (state.useOverride && comp.overrideDelta !== 0) parts.push(`${n.signed(comp.overrideDelta)} ${t("units.kcal")}`);
  return (
    <span className="block text-xs text-panel-ink-2">
      {parts.map((part, i) => (
        <Fragment key={i}>
          {i > 0 && " · "}
          <span className="whitespace-nowrap">{part}</span>
        </Fragment>
      ))}
    </span>
  );
}
