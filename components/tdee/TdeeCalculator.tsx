"use client";

import { useMemo, type ReactNode } from "react";
import { compute } from "@/lib/tdee/compute";
import { ActivityModeTabs } from "./ActivityModeTabs";
import { BodyFields } from "./BodyFields";
import { GoalAdjustment } from "./GoalAdjustment";
import { MobileTargetBar, Results } from "./Results";
import { useTdeeState } from "./useTdeeState";

/**
 * Two columns on desktop: page header + form on the left, results on the right starting level
 * with the title and sticking while the form scrolls. `header` and `footer` are server-rendered.
 */
export function TdeeCalculator({ header, footer }: { header: ReactNode; footer: ReactNode }) {
  const [state, update] = useTdeeState();
  const comp = useMemo(() => compute(state), [state]);
  const props = { state, update, comp };
  return (
    <div className="grid gap-10 pb-20 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-14 lg:pb-0 xl:grid-cols-[minmax(0,1fr)_26rem]">
      <div className="min-w-0">
        {header}
        <form onSubmit={(e) => e.preventDefault()} noValidate>
          <BodyFields {...props} />
          <ActivityModeTabs {...props} />
          <GoalAdjustment {...props} />
        </form>
        <div className="hidden lg:block">{footer}</div>
      </div>
      <div className="lg:sticky lg:top-6 lg:mt-16 lg:max-h-[calc(100dvh-3rem)] lg:self-start lg:overflow-y-auto lg:overscroll-contain lg:rounded-[24px] lg:[scrollbar-width:thin]">
        <Results state={state} comp={comp} />
      </div>
      <div className="lg:hidden">{footer}</div>
      <MobileTargetBar comp={comp} />
    </div>
  );
}
