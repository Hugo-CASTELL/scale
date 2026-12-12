"use client";

import { useTranslations } from "next-intl";
import { NumberField, RadioGroup } from "@/components/tdee/fields";
import { useNumberFormat } from "@/components/tdee/useNumberFormat";
import {
  FAT_BY,
  FAT_KG_PRESETS,
  FAT_KG_PRESET_OPTIONS,
  FAT_PCT_PRESETS,
  FAT_PCT_PRESET_OPTIONS,
  PROTEIN_PRESETS,
  PROTEIN_PRESET_OPTIONS,
  type FatKgPreset,
  type ProteinPreset,
} from "@/lib/macros/constants";
import type { MacroComputation } from "@/lib/macros/compute";
import type { MacroState } from "@/lib/macros/state";
import { kgToLb } from "@/lib/tdee/units";
import type { MacroUpdate } from "./useMacroState";

interface FieldsProps {
  state: MacroState;
  update: MacroUpdate;
  comp: MacroComputation;
}

/**
 * Protein level: presets in g/kg, or a custom amount. `describe` replaces the page's preset
 * descriptions (the quiz words them its own way).
 */
export function ProteinFields({ state, update, comp, describe }: FieldsProps & { describe?: (id: ProteinPreset) => string }) {
  const t = useTranslations("Macros.protein");
  const n = useNumberFormat();
  const perLbHint = comp.unit === "imperial" && comp.proteinPerKg !== null ? t("perLb", { value: n.dec(comp.proteinPerKg / kgToLb(1), 2) }) : undefined;
  return (
    <div className="grid gap-6">
      <RadioGroup
        legend={t("presetsLegend")}
        hideLegend={!!describe}
        name="protein-preset"
        variant="cards"
        columns="grid-cols-1 gap-1.5"
        compact
        value={state.proteinPreset}
        onChange={(proteinPreset) =>
          // Custom starts from the preset that was selected, so the numbers don't jump.
          update((s) => ({
            ...s,
            proteinPreset,
            proteinPerKg: proteinPreset === "custom" && s.proteinPreset !== "custom" ? String(PROTEIN_PRESETS[s.proteinPreset]) : s.proteinPerKg,
          }))
        }
        options={PROTEIN_PRESET_OPTIONS.map((id) => ({
          value: id,
          label: t(`presets.${id}.label`),
          description: describe ? describe(id) : t(`presets.${id}.description`),
          aside: id === "custom" ? undefined : t("perKg", { value: n.dec(PROTEIN_PRESETS[id], 1) }),
        }))}
      />
      {state.proteinPreset === "custom" && (
        <NumberField
          className="sm:max-w-xs"
          label={t("custom")}
          unit="g/kg"
          value={state.proteinPerKg}
          onChange={(proteinPerKg) => update((s) => ({ ...s, proteinPerKg }))}
          error={comp.errors.proteinPerKg}
          hint={perLbHint}
        />
      )}
    </div>
  );
}

/**
 * Fat: set from body weight (presets in g/kg or a custom amount), or as a share of calories
 * (diet styles or a custom share). `describe` replaces the body-weight presets' descriptions.
 */
export function FatFields({ state, update, comp, describe }: FieldsProps & { describe?: (id: FatKgPreset) => string }) {
  const t = useTranslations("Macros.fat");
  const n = useNumberFormat();
  return (
    <div className="grid gap-6">
      <RadioGroup
        legend={t("byLegend")}
        name="fat-by"
        value={state.fatBy}
        onChange={(fatBy) => update((s) => ({ ...s, fatBy }))}
        options={FAT_BY.map((by) => ({ value: by, label: t(`by.${by}`) }))}
      />
      {state.fatBy === "perKg" ? (
        <>
          <RadioGroup
            legend={t("legend")}
            hideLegend
            name="fat-kg-preset"
            variant="cards"
            columns="grid-cols-1 gap-1.5"
            compact
            value={state.fatKgPreset}
            onChange={(fatKgPreset) =>
              update((s) => ({
                ...s,
                fatKgPreset,
                fatPerKg: fatKgPreset === "custom" && s.fatKgPreset !== "custom" ? String(FAT_KG_PRESETS[s.fatKgPreset]) : s.fatPerKg,
              }))
            }
            options={FAT_KG_PRESET_OPTIONS.map((id) => ({
              value: id,
              label: t(`kgPresets.${id}.label`),
              description: describe ? describe(id) : t(`kgPresets.${id}.description`),
              aside: id === "custom" ? undefined : t("perKg", { value: n.dec(FAT_KG_PRESETS[id], 1) }),
            }))}
          />
          {state.fatKgPreset === "custom" && (
            <NumberField
              className="sm:max-w-xs"
              label={t("customKg")}
              unit="g/kg"
              value={state.fatPerKg}
              onChange={(fatPerKg) => update((s) => ({ ...s, fatPerKg }))}
              error={comp.errors.fatPerKg}
            />
          )}
        </>
      ) : (
        <>
          <RadioGroup
            legend={t("legend")}
            hideLegend
            name="fat-pct-preset"
            variant="cards"
            columns="grid-cols-1 gap-1.5"
            compact
            value={state.fatPctPreset}
            onChange={(fatPctPreset) =>
              update((s) => ({
                ...s,
                fatPctPreset,
                fatPct: fatPctPreset === "custom" && s.fatPctPreset !== "custom" ? String(FAT_PCT_PRESETS[s.fatPctPreset]) : s.fatPct,
              }))
            }
            options={FAT_PCT_PRESET_OPTIONS.map((id) => ({
              value: id,
              label: t(`pctPresets.${id}.label`),
              description: t(`pctPresets.${id}.description`),
              aside: id === "custom" ? undefined : t("pct", { value: FAT_PCT_PRESETS[id] }),
            }))}
          />
          {state.fatPctPreset === "custom" && (
            <NumberField
              className="sm:max-w-xs"
              label={t("customPct")}
              unit="%"
              integer
              value={state.fatPct}
              onChange={(fatPct) => update((s) => ({ ...s, fatPct }))}
              error={comp.errors.fatPct}
            />
          )}
          {comp.split && <p className="text-sm text-ink-2">{t("pctResult", { value: n.dec(comp.split.fat.perKg, 2) })}</p>}
        </>
      )}
    </div>
  );
}
