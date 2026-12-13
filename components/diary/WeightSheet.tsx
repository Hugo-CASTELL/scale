"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { useWeightFormat } from "@/components/dashboard/weight/useWeightFormat";
import { WeightForm, type EditRequest } from "@/components/dashboard/weight/WeightForm";
import { useTimeZone } from "@/components/layout/useLocalDate";
import { Link } from "@/i18n/navigation";
import type { Sex } from "@/lib/tdee/bmr";
import type { UnitSystem } from "@/lib/tdee/units";
import { dayNumber, type WeightDTO } from "@/lib/weights/trend";
import { Sheet } from "./Sheet";

/**
 * The diary's weight action: today's weigh-in with its time (the dashboard's form), and the last
 * ones, each of which can be loaded back into the form to correct it.
 */
export function WeightSheet({
  weights,
  unit,
  defaultSex,
  today,
  defaultTime,
  initialEdit,
  onClosed,
}: {
  weights: WeightDTO[];
  unit: UnitSystem;
  defaultSex: Sex;
  today: string;
  defaultTime: string;
  initialEdit: EditRequest | null;
  onClosed: () => void;
}) {
  const t = useTranslations("Diary.weight");
  const f = useWeightFormat(unit);
  const format = useFormatter();
  const timeZone = useTimeZone();
  const [edit, setEdit] = useState(initialEdit);
  const recent = weights.slice(-5).reverse();

  return (
    <Sheet open onClose={onClosed} title={t("title")}>
      <WeightForm weights={weights} today={today} unit={unit} defaultSex={defaultSex} edit={edit} onEdited={() => setEdit(null)} stacked defaultTime={defaultTime} />

      <section aria-labelledby="weight-history" className="mt-8">
        <h3 id="weight-history" className="caps border-b border-line pb-2 text-ink-2">
          {t("history")}
        </h3>
        {recent.length === 0 ? (
          <p className="py-3 text-sm text-ink-2">{t("none")}</p>
        ) : (
          <ul className="divide-y divide-line">
            {recent.map((w) => {
              const date = f.day(dayNumber(w.date)!);
              return (
                <li key={w.date} className="flex items-center gap-3 py-2.5 tabular-nums">
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{f.weight(w.weightKg)}</span>
                    <span className="block text-sm text-ink-2">
                      {date}
                      {w.measuredAt && ` · ${format.dateTime(new Date(w.measuredAt), { hour: "numeric", minute: "2-digit", timeZone })}`}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setEdit({ ...w, at: Date.now() })}
                    aria-label={t("editLabel", { date })}
                    className="focus-ring inline-flex min-h-9 items-center rounded-full px-3 text-sm text-ink-2 underline decoration-line underline-offset-4 hover:text-ink hover:decoration-ink"
                  >
                    {t("edit")}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <p className="mt-4">
          <Link href="/dashboard" className="focus-ring inline-flex items-center gap-2 rounded text-sm font-medium underline underline-offset-4 hover:text-accent">
            {t("dashboard")}
            <span aria-hidden="true">→</span>
          </Link>
        </p>
      </section>
    </Sheet>
  );
}
