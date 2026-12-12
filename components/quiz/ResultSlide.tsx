"use client";

import { useTranslations } from "next-intl";
import { useNumberFormat } from "@/components/tdee/useNumberFormat";
import { Link } from "@/i18n/navigation";
import type { Computation } from "@/lib/tdee/compute";
import type { TdeeState } from "@/lib/tdee/state";
import { kgToLb } from "@/lib/tdee/units";

/** The payoff: the daily target, what it is made of, and what to do with it. */
export function ResultSlide({ state, comp }: { state: TdeeState; comp: Computation }) {
  const t = useTranslations("CalorieQuiz.result");
  const tt = useTranslations("Tdee");
  const n = useNumberFormat();
  if (comp.maintenance === null || comp.bmr === null || !comp.body) return null;

  const target = comp.maintenance + comp.adjustment;
  const kgPerWeek = (comp.ratePct / 100) * comp.body.kg;
  const change = state.unit === "metric" ? kgPerWeek : kgToLb(kgPerWeek);
  const weightUnit = state.unit === "metric" ? tt("units.kg") : tt("units.lb");

  const rows = [
    { label: t("maintenance"), value: `${n.kcal(comp.maintenance)} ${tt("units.kcal")}` },
    { label: t("bmr"), value: `${n.kcal(comp.bmr)} ${tt("units.kcal")}` },
    { label: t("adjustment"), value: `${n.signed(comp.adjustment)} ${tt("units.kcal")}` },
    {
      label: t("weekly"),
      value: Math.abs(change) < 0.005 ? t("stable") : t("perWeek", { value: n.signedDec(change, 2), unit: weightUnit }),
    },
  ];

  return (
    <div>
      <div className="rounded-[24px] bg-panel p-6 text-panel-ink">
        <p className="font-display text-[clamp(3.5rem,18vw,5.5rem)] leading-none font-semibold tracking-[-0.05em] tabular-nums">{n.kcal(target)}</p>
        <p className="caps mt-2 text-panel-ink-2">{t("unit")}</p>
        <dl className="mt-6 grid gap-2 border-t border-panel-line pt-4 text-sm">
          {rows.map((r) => (
            <div key={r.label} className="flex items-baseline justify-between gap-4">
              <dt className="text-panel-ink-2">{r.label}</dt>
              <dd className="font-medium tabular-nums">{r.value}</dd>
            </div>
          ))}
        </dl>
      </div>
      {target < comp.bmr && <p className="mt-4 text-sm font-medium text-alert">{tt("results.belowBmr", { bmr: n.kcal(comp.bmr) })}</p>}
      <p className="mt-6 leading-relaxed">{t("next")}</p>
      <p className="mt-4">
        <Link href="/quiz/macros" className="focus-ring inline-flex items-center gap-2 rounded font-medium text-accent underline-offset-4 hover:underline">
          {t("macrosLink")}
          <span aria-hidden="true">→</span>
        </Link>
      </p>
      <p className="mt-4 text-sm leading-relaxed text-ink-2">{tt("disclaimer")}</p>
    </div>
  );
}
