"use client";

import { useState } from "react";
import { WeightForm, type EditRequest } from "@/components/dashboard/weight/WeightForm";
import { useTimeZone } from "@/components/layout/useLocalDate";
import type { Sex } from "@/lib/tdee/bmr";
import type { UnitSystem } from "@/lib/tdee/units";
import { localDate, type WeightDTO } from "@/lib/weights/trend";

/** The weight form of the quick log page, opened on a past weigh-in when one is asked for. */
export function QuickWeightLog({
  weights,
  unit,
  defaultSex,
  now,
  initialEdit,
}: {
  weights: WeightDTO[];
  unit: UnitSystem;
  defaultSex: Sex;
  now: string;
  /** The weigh-in to correct (from the dashboard's table), null for today's. */
  initialEdit: EditRequest | null;
}) {
  const timeZone = useTimeZone();
  const [edit, setEdit] = useState(initialEdit);
  return (
    <WeightForm
      weights={weights}
      today={localDate(now, timeZone)}
      unit={unit}
      defaultSex={defaultSex}
      edit={edit}
      onEdited={() => setEdit(null)}
    />
  );
}
