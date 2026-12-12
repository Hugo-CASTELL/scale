"use client";

import { useTranslations } from "next-intl";
import { Suspense, use, useEffect, useMemo, type ReactNode } from "react";
import type { PinStatus } from "@/lib/goals/data";
import { compute } from "@/lib/tdee/compute";
import { useDeviceUnit } from "@/components/layout/useUnitPreference";
import { ActivityModeTabs } from "./ActivityModeTabs";
import { BodyFields } from "./BodyFields";
import { GoalAdjustment } from "./GoalAdjustment";
import { Comparison, type SlotView } from "./Comparison";
import { PinGoal } from "./PinGoal";
import { MobileTargetBar, Results } from "./Results";
import { seedUnit, useCompareState, useTdeeState } from "./useTdeeState";

/**
 * Two columns on desktop: page header + form on the left, results on the right starting level
 * with the title and sticking while the form scrolls. `header` and `footer` are server-rendered;
 * `pinStatus` is an unresolved session read, so the pin control streams in on its own.
 */
export function TdeeCalculator({ header, footer, pinStatus }: { header: ReactNode; footer: ReactNode; pinStatus: Promise<PinStatus> }) {
  const t = useTranslations("Tdee.compare");
  const [state, update] = useTdeeState();
  const [compare, change] = useCompareState();
  const comp = useMemo(() => compute(state), [state]);
  const props = { state, update, comp };
  // The active slot mirrors the live form; the others are frozen snapshots.
  const slots = useMemo<SlotView[]>(
    () =>
      compare.enabled
        ? compare.slots.map((s) => (s.id === compare.activeId ? { id: s.id, state, comp } : { id: s.id, state: s.state, comp: compute(s.state) }))
        : [],
    [compare, state, comp],
  );
  const editing = compare.enabled ? compare.activeId : null;
  return (
    <div className="grid gap-10 pb-20 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-14 lg:pb-0 xl:grid-cols-[minmax(0,1fr)_26rem]">
      <div className="min-w-0">
        {header}
        {editing && (
          <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-line px-3 py-1 text-sm">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-warm" />
            {t("editingBanner", { id: editing })}
          </p>
        )}
        <form onSubmit={(e) => e.preventDefault()} noValidate>
          <BodyFields {...props} />
          <ActivityModeTabs {...props} />
          <GoalAdjustment {...props} />
        </form>
        <div className="hidden lg:block">{footer}</div>
      </div>
      <div className="lg:sticky lg:top-20 lg:mt-16 lg:max-h-[calc(100dvh-6rem)] lg:self-start lg:overflow-y-auto lg:overscroll-contain lg:rounded-[24px] lg:[scrollbar-width:thin]">
        <Results
          state={state}
          comp={comp}
          editing={editing}
          comparison={<Comparison compare={compare} change={change} slots={slots} />}
          pin={(target) => (
            <Suspense fallback={<div aria-hidden="true" className="mt-3 h-10" />}>
              <PinGoal status={pinStatus} state={state} target={target} />
            </Suspense>
          )}
        />
      </div>
      <div className="lg:hidden">{footer}</div>
      <MobileTargetBar comp={comp} editing={editing} />
      <Suspense fallback={null}>
        <SeedUnit status={pinStatus} />
      </Suspense>
    </div>
  );
}

/**
 * Renders nothing: once the session is read, the unit setting (the account's when signed in,
 * else this device's) becomes the form's starting unit.
 */
function SeedUnit({ status }: { status: Promise<PinStatus> }) {
  const s = use(status);
  const [deviceUnit] = useDeviceUnit();
  const unit = s.signedIn ? s.unit : deviceUnit;
  useEffect(() => {
    if (unit) seedUnit(unit);
  }, [unit]);
  return null;
}
