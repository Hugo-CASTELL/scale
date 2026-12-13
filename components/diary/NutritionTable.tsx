"use client";

import { useFormatter, useTranslations } from "next-intl";
import { MICRO_KEYS, microInUnit, type Basis, type CoreNutrient, type MicroNutrient, type NutrientProfile } from "@/lib/foods/nutrients";

/** Label order, as on a nutrition label; the indented ones are "of which". */
const MAIN: { key: CoreNutrient; sub?: boolean }[] = [
  { key: "kcal" },
  { key: "fat" },
  { key: "saturatedFat", sub: true },
  { key: "carbs" },
  { key: "sugars", sub: true },
  { key: "fiber" },
  { key: "protein" },
  { key: "salt" },
  { key: "sodium" },
];
const DETAILS: MicroNutrient[] = ["transFat", "monounsaturatedFat", "polyunsaturatedFat", "cholesterol", "caffeine"];
const VITAMINS = MICRO_KEYS.filter((k) => k.startsWith("vitamin") || k === "biotin");
const MINERALS = MICRO_KEYS.filter((k) => !DETAILS.includes(k) && !VITAMINS.includes(k));

/**
 * A food's full profile: the main values always (unknown ones said so, never shown as zero), the
 * details, vitamins and minerals only when the source gives them. Per 100 g/ml and, when a portion
 * is given, for that portion.
 */
export function NutritionTable({ per100, portion, basis }: { per100: NutrientProfile; portion: NutrientProfile | null; basis: Basis }) {
  const t = useTranslations("Diary");
  const format = useFormatter();
  const n = (v: number, max = 1) => format.number(v, { maximumFractionDigits: v !== 0 && Math.abs(v) < 1 ? Math.max(max, 2) : max });

  const core = (p: NutrientProfile, key: CoreNutrient) => {
    const v = p[key];
    if (v === null) return <span className="text-ink-2">{t("editor.notReported")}</span>;
    return key === "kcal" ? `${format.number(v, { maximumFractionDigits: 0 })} ${t("units.kcal")}` : `${n(v)} g`;
  };
  const micro = (p: NutrientProfile, key: MicroNutrient) => {
    const grams = p.micros[key];
    if (grams === undefined) return <span className="text-ink-2">{t("editor.notReported")}</span>;
    const { value, unit } = microInUnit(key, grams);
    return `${format.number(value, { maximumSignificantDigits: 3 })} ${unit}`;
  };

  const groups = [
    { id: "details", keys: DETAILS.filter((k) => per100.micros[k] !== undefined) },
    { id: "vitamins", keys: VITAMINS.filter((k) => per100.micros[k] !== undefined) },
    { id: "minerals", keys: MINERALS.filter((k) => per100.micros[k] !== undefined) },
  ] as const;

  const head = (
    <thead>
      <tr className="text-left">
        <th scope="col" className="caps py-2 pr-3 font-medium text-ink-2">
          <span className="sr-only">{t("editor.nutrition")}</span>
        </th>
        <th scope="col" className="caps py-2 pr-3 text-right font-medium text-ink-2">
          {t("logger.per100", { unit: t(`units.${basis}`) })}
        </th>
        {portion && (
          <th scope="col" className="caps py-2 text-right font-medium text-ink-2">
            {t("editor.portion")}
          </th>
        )}
      </tr>
    </thead>
  );

  return (
    <div className="grid gap-5">
      <table className="w-full text-sm tabular-nums">
        <caption className="sr-only">{t("editor.nutrition")}</caption>
        {head}
        <tbody>
          {MAIN.map(({ key, sub }) => (
            <tr key={key} className="border-t border-line">
              <th scope="row" className={`py-2 pr-3 text-left font-normal ${sub ? "pl-4 text-ink-2" : "font-medium"}`}>
                {t(`nutrients.${key}`)}
              </th>
              <td className="py-2 pr-3 text-right">{core(per100, key)}</td>
              {portion && <td className="py-2 text-right font-medium">{core(portion, key)}</td>}
            </tr>
          ))}
        </tbody>
      </table>

      {groups.map(
        (group) =>
          group.keys.length > 0 && (
            <table key={group.id} className="w-full text-sm tabular-nums">
              <caption className="caps pb-1 text-left text-ink-2">{t(`nutrients.groups.${group.id}`)}</caption>
              <tbody>
                {group.keys.map((key) => (
                  <tr key={key} className="border-t border-line">
                    <th scope="row" className="py-2 pr-3 text-left font-normal">
                      {t(`nutrients.${key}`)}
                    </th>
                    <td className="py-2 pr-3 text-right">{micro(per100, key)}</td>
                    {portion && <td className="py-2 text-right font-medium">{micro(portion, key)}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          ),
      )}

      <p className="text-xs text-ink-2">{t("editor.missingNote")}</p>
    </div>
  );
}
