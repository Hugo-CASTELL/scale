"use client";

import { useTranslations } from "next-intl";
import { useId } from "react";
import { InfoTip } from "@/components/tdee/InfoTip";
import { useNumberFormat } from "@/components/tdee/useNumberFormat";
import type { MacroComputation } from "@/lib/macros/compute";
import { MACRO_PRIORITY, MACROS, MIN_FAT_G_PER_KG, type Macro } from "@/lib/macros/constants";
import type { MacroState } from "@/lib/macros/state";

/** One colour per macro, the same in the bar, the dots and the quiz illustration. */
export const MACRO_TONE: Record<Macro, string> = { protein: "bg-accent", fat: "bg-warm", carbs: "bg-panel-ink" };

/** The three macros: a stacked bar of their calorie shares, then grams, calories and share of each. */
export function MacroSplit({ comp }: { comp: MacroComputation }) {
  const t = useTranslations("Macros.results");
  const n = useNumberFormat();
  const { split } = comp;
  if (!split) return null;
  return (
    <div>
      <div aria-hidden="true" className="flex h-3 gap-0.5 overflow-hidden rounded-full">
        {MACROS.map((m) =>
          split[m].pct > 0 ? <div key={m} className={`${MACRO_TONE[m]} transition-[flex-grow] duration-300`} style={{ flexGrow: split[m].pct }} /> : null,
        )}
      </div>
      <dl className="mt-5 grid grid-cols-3 gap-3">
        {MACROS.map((m) => (
          <div key={m} className="min-w-0">
            <dt className="caps flex items-center gap-1.5 text-panel-ink-2">
              <span aria-hidden="true" className={`size-2 flex-none rounded-full ${MACRO_TONE[m]}`} />
              <span className="truncate">{t(`macros.${m}`)}</span>
            </dt>
            <dd className="mt-1">
              <span className="block font-display text-[clamp(1.5rem,5vw,2rem)] leading-none font-semibold tracking-[-0.03em] tabular-nums">
                {t("grams", { value: n.kcal(split[m].grams) })}
              </span>
              <span className="mt-1.5 block text-xs text-panel-ink-2 tabular-nums">
                {t("detail", { kcal: n.kcal(split[m].kcal), pct: n.dec(split[m].pct, 0) })}
              </span>
              {m !== "carbs" && <span className="block text-xs text-panel-ink-2 tabular-nums">{t("perKg", { value: n.dec(split[m].perKg, 1) })}</span>}
              <span className="mt-2 block">
                <PriorityTag macro={m} tone="panel" />
              </span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** Rank in the priority order and whether the macro is essential: "1 · Essential". */
export function PriorityTag({ macro, tone = "paper" }: { macro: Macro; tone?: "paper" | "panel" }) {
  const t = useTranslations("Macros.priority");
  const rank = MACRO_PRIORITY.indexOf(macro) + 1;
  const essential = macro !== "carbs";
  const border = tone === "panel" ? "border-panel-line" : "border-line";
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border ${border} py-0.5 pr-2 pl-0.5 text-[0.6875rem] font-medium`}>
      <span aria-hidden="true" className={`grid size-4 place-items-center rounded-full text-[0.625rem] font-semibold tabular-nums ${essential ? "bg-accent text-paper" : "bg-warm text-[#161514]"}`}>
        {rank}
      </span>
      {essential ? t("essential") : t("flexible")}
    </span>
  );
}

/** Warnings about a goal too small for protein and fat, or too little fat. */
export function MacroWarnings({ comp }: { comp: MacroComputation }) {
  const t = useTranslations("Macros.results");
  const n = useNumberFormat();
  return (
    <div role="status">
      {comp.warnings.proteinCapped && <p className="mt-5 rounded-[14px] border border-warm/50 bg-warm/10 p-3 text-sm text-panel-ink">{t("proteinCapped")}</p>}
      {comp.warnings.fatTrimmed && comp.fatTarget !== null && (
        <p className="mt-5 rounded-[14px] border border-warm/50 bg-warm/10 p-3 text-sm text-panel-ink">{t("fatTrimmed", { target: n.kcal(comp.fatTarget) })}</p>
      )}
      {comp.warnings.lowFat && comp.kg !== null && (
        <p className="mt-5 rounded-[14px] border border-warm/50 bg-warm/10 p-3 text-sm text-panel-ink">
          {t("lowFat", { grams: n.kcal(MIN_FAT_G_PER_KG * comp.kg) })}
        </p>
      )}
    </div>
  );
}

/** The results panel of the macros page: the calorie goal and its split. */
export function MacroResults({ state, comp }: { state: MacroState; comp: MacroComputation }) {
  const t = useTranslations("Macros.results");
  const tf = useTranslations("Macros.fat");
  const n = useNumberFormat();
  const headingId = useId();
  const { split } = comp;

  return (
    <section id="macro-results" aria-labelledby={headingId} className="scroll-mt-6 rounded-[24px] bg-panel p-5 text-panel-ink shadow-[0_24px_60px_-30px_var(--panel-shadow)] sm:p-6">
      <div className="flex items-center justify-between gap-4">
        <h2 id={headingId} className="caps text-panel-ink-2">
          {t("heading")}
        </h2>
        <span className="rounded-full border border-panel-line px-3 py-1 text-xs font-medium">{state.fatBy === "perKg" ? tf(`kgPresets.${state.fatKgPreset}.label`) : tf(`pctPresets.${state.fatPctPreset}.label`)}</span>
      </div>

      <p role="status" className="sr-only">
        {split ? t("summary", { protein: n.kcal(split.protein.grams), fat: n.kcal(split.fat.grams), carbs: n.kcal(split.carbs.grams) }) : ""}
      </p>

      <div className="mt-6" aria-hidden={comp.kcal === null}>
        <p className="caps text-panel-ink-2">
          {t("goal")}
          {comp.from === "calculator" && <span className="normal-case tracking-normal"> · {t("fromCalculator")}</span>}
        </p>
        <p className="mt-1 flex items-baseline gap-2">
          <span className="font-display text-[clamp(3.5rem,6vw,4.75rem)] leading-none font-semibold tracking-[-0.045em] tabular-nums">
            {comp.kcal !== null ? n.kcal(comp.kcal) : <span className="text-panel-ink-2/40">—</span>}
          </span>
          <span className="text-panel-ink-2">{t("kcalPerDay")}</span>
        </p>
        <div aria-hidden="true" className="mt-4 h-0.5 w-full rounded-full bg-linear-to-r from-warm via-warm to-accent" />
      </div>

      {split ? (
        <div className="mt-6">
          <p className="caps mb-3 text-panel-ink-2">{t("split")}</p>
          <MacroSplit comp={comp} />
        </div>
      ) : (
        <p className="mt-5 text-panel-ink-2">{t("incomplete")}</p>
      )}

      <div className="mt-5 flex items-center gap-2 text-sm text-panel-ink-2">
        <span>{t("howLabel")}</span>
        <InfoTip field={t("howLabel")} tone="panel">
          {t("formula")}
        </InfoTip>
      </div>

      <MacroWarnings comp={comp} />
    </section>
  );
}

/** Phones: the split pinned to the bottom of the screen, a tap away from the panel. */
export function MobileMacroBar({ comp }: { comp: MacroComputation }) {
  const t = useTranslations("Macros.results");
  const n = useNumberFormat();
  const { split } = comp;
  if (!split) return null;
  const grams = (m: Macro) => t("grams", { value: n.kcal(split[m].grams) });
  return (
    <a
      href="#macro-results"
      className="focus-ring fixed inset-x-4 bottom-4 z-30 flex items-center justify-between gap-3 rounded-full bg-panel px-5 py-3 text-panel-ink shadow-[0_12px_32px_-12px_var(--panel-shadow)] lg:hidden"
    >
      <span className="caps text-panel-ink-2">{t("mobileLabel")}</span>
      <span className="font-display text-lg font-semibold tracking-[-0.02em] tabular-nums">
        {t("mobile", { protein: grams("protein"), fat: grams("fat"), carbs: grams("carbs") })}
        <span aria-hidden="true" className="ml-2 text-panel-ink-2">
          ↓
        </span>
      </span>
    </a>
  );
}
