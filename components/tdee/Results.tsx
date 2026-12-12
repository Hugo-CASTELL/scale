"use client";

import { useTranslations } from "next-intl";
import { useId, type ReactNode } from "react";
import type { Computation } from "@/lib/tdee/compute";
import { Link } from "@/i18n/navigation";
import { InfoTip } from "./InfoTip";
import type { SectionProps } from "./types";
import { useNumberFormat } from "./useNumberFormat";

/**
 * `comparison` is the compare toggle/list; `editing` is the active slot while comparison is on;
 * `pin` renders the pin control for a given target, shown under the main figure once complete.
 */
export function Results({
  state,
  comp,
  comparison,
  editing,
  pin,
}: Omit<SectionProps, "update"> & { comparison?: ReactNode; editing?: string | null; pin?: (target: number) => ReactNode }) {
  const t = useTranslations("Tdee.results");
  const tg = useTranslations("Tdee.goal");
  const n = useNumberFormat();
  const headingId = useId();
  const { bmr, maintenance, adjustment } = comp;
  const ready = bmr !== null && maintenance !== null;
  const target = ready ? maintenance + adjustment : null;

  const lowest = comp.deeper ? Math.min(comp.deeper.rest + adjustment, target ?? Infinity) : target;
  const belowBmr = ready && lowest !== null && lowest < bmr;

  return (
    <section id="results" aria-labelledby={headingId} className="scroll-mt-6 rounded-[24px] bg-panel p-5 text-panel-ink shadow-[0_24px_60px_-30px_var(--panel-shadow)] sm:p-6">
      <div className="flex items-center justify-between gap-4">
        <h2 id={headingId} className="caps text-panel-ink-2">
          {t("heading")}
        </h2>
        <span className="rounded-full border border-panel-line px-3 py-1 text-xs font-medium">
          {editing && <span className="text-panel-warm">{t("stateChip", { id: editing })} · </span>}
          {tg(`presets.${state.goalPreset}`)}
        </span>
      </div>

      <p role="status" className="sr-only">
        {target !== null ? t("summary", { kcal: n.kcal(target) }) : ""}
      </p>

      <div className="mt-6" aria-hidden={!ready}>
        <p className="caps text-panel-ink-2">{t("target")}</p>
        <p className="mt-1 flex items-baseline gap-2">
          <span className="font-display text-[clamp(3.5rem,6vw,4.75rem)] leading-none font-semibold tracking-[-0.045em] tabular-nums">
            {target !== null ? n.kcal(target) : <span className="text-panel-ink-2/40">—</span>}
          </span>
          <span className="text-panel-ink-2">{t("kcalPerDay")}</span>
        </p>
        {/* Warm-to-teal rule under the main figure. */}
        <div aria-hidden="true" className="mt-4 h-0.5 w-full rounded-full bg-linear-to-r from-warm via-warm to-accent" />
      </div>

      {target !== null && pin?.(target)}
      {target !== null && (
        <p className="mt-3 text-sm">
          <Link href="/macros" className="focus-ring inline-flex items-center gap-1.5 rounded font-medium underline-offset-4 hover:underline">
            {t("macrosLink")}
            <span aria-hidden="true">→</span>
          </Link>
        </p>
      )}

      {!ready ? (
        <p className="mt-5 text-panel-ink-2">{t("incomplete")}</p>
      ) : (
        <dl className="mt-5 grid grid-cols-2 gap-4">
          <div>
            <dt className="caps text-panel-ink-2">{t("maintenance")}</dt>
            <dd className="mt-1 font-display text-2xl font-semibold tracking-[-0.02em] tabular-nums">{n.kcal(maintenance)}</dd>
          </div>
          <div>
            <dt className="caps text-panel-ink-2">{t("bmrShort")}</dt>
            <dd className="mt-1 font-display text-2xl font-semibold tracking-[-0.02em] tabular-nums">{n.kcal(bmr)}</dd>
          </div>
        </dl>
      )}

      <EquationNote comp={comp} />

      {comparison}

      {ready && (
        <>
          <Scenarios comp={comp} selected={state.goalPreset} bmr={bmr} />
          {comp.deeper && <DayTable comp={comp} />}
          <details open className="group mt-6 border-t border-panel-line pt-4 text-sm">
            <summary className="caps flex cursor-pointer list-none items-center justify-between text-panel-ink-2 hover:text-panel-ink [&::-webkit-details-marker]:hidden">
              {t("breakdown")}
              <span aria-hidden="true" className="transition-transform group-open:rotate-45">
                +
              </span>
            </summary>
            <dl className="mt-3 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 tabular-nums">
              <Row label={t("bmrShort")} value={n.kcal(bmr)} />
              {state.mode === "quick" && <Row label={t("maintenance")} value={`× ${n.dec(maintenance / bmr, 3)} = ${n.kcal(maintenance)}`} />}
              {comp.refined && (
                <>
                  <Row label={t("base")} value={n.kcal(comp.refined.base)} />
                  <Row label={t("steps")} value={n.signed(comp.refined.steps)} />
                  <Row label={t("exercise")} value={n.signed(comp.refined.exercise)} />
                </>
              )}
              {comp.deeper && <Row label={t("days.average")} value={n.kcal(comp.deeper.weeklyAverage)} />}
              <Row
                label={
                  comp.ratePct === 0
                    ? tg(`presets.${state.goalPreset}`)
                    : `${tg(`presets.${state.goalPreset}`)} · ${t("perWeek", { rate: n.signedDec(comp.ratePct, 2) })}`
                }
                value={n.signed(comp.goalDelta)}
              />
              {comp.overrideDelta !== 0 && <Row label={t("override")} value={n.signed(comp.overrideDelta)} />}
              <Row label={t("target")} value={n.kcal(target!)} strong />
            </dl>
          </details>
        </>
      )}

      <div role="status">
        {ready && comp.goalCapped && (
          <p className="mt-5 rounded-[14px] border border-panel-line p-3 text-sm text-panel-ink-2">
            {t("cappedNote", {
              requested: n.signed(comp.requestedGoalDelta),
              applied: n.signed(comp.goalDelta),
              rate: `${n.signedDec(comp.ratePct, 2)} %`,
            })}
          </p>
        )}
        {belowBmr && (
          <p className="mt-5 rounded-[14px] border border-warm/50 bg-warm/10 p-3 text-sm text-panel-ink">{t("belowBmr", { bmr: n.kcal(bmr) })}</p>
        )}
      </div>
    </section>
  );
}

/** Read-only equation, shown discreetly; details and the calculation live in the info bubble. */
function EquationNote({ comp }: { comp: Computation }) {
  const t = useTranslations("Tdee.equation");
  const n = useNumberFormat();
  const eq = comp.equation;
  const b = comp.body;

  let withValues: string | null = null;
  if (comp.bmr !== null && b) {
    withValues =
      eq !== "mifflin" && comp.lean !== null
        ? t(`${eq}.withValues`, { lean: n.dec(comp.lean), bmr: n.kcal(comp.bmr) })
        : t("mifflin.withValues", {
            weight: n.dec(b.kg),
            height: n.dec(b.cm),
            age: n.dec(b.age ?? 0, 0),
            sign: b.sex === "male" ? "+" : "−",
            constant: b.sex === "male" ? 5 : 161,
            bmr: n.kcal(comp.bmr),
          });
  }

  return (
    <div className="mt-5 flex items-center gap-2 text-sm text-panel-ink-2">
      <span>
        {t("legend")} · <span aria-live="polite" className="text-panel-ink">{t(`${eq}.name`)}</span>
      </span>
      <InfoTip field={t("legend")} tone="panel">
        <span className="block font-medium">{t(`${eq}.name`)}</span>
        <span className="mt-1 block text-ink-2">
          {t(`${eq}.reason`)} {t("locked")}
        </span>
        <span className="mt-2 block rounded-lg bg-field p-2 font-mono text-xs">{t(`${eq}.formula`)}</span>
        <span className="mt-2 block font-mono text-xs">{withValues ?? t("incomplete")}</span>
        <span className="mt-2 block text-ink-2">{t("info")}</span>
        <span className="mt-2 block text-xs text-ink-2 italic">{t(`${eq}.source`)}</span>
      </InfoTip>
    </div>
  );
}

function Scenarios({ comp, selected, bmr }: { comp: Computation; selected: string; bmr: number }) {
  const t = useTranslations("Tdee.results");
  const tg = useTranslations("Tdee.goal");
  const n = useNumberFormat();
  return (
    <div className="mt-6 border-t border-panel-line pt-4">
      <div className="mb-2 flex items-center gap-2">
        <h3 className="caps text-panel-ink-2">{t("scenarios")}</h3>
        <InfoTip field={t("scenarios")} tone="panel">
          {t("scenariosInfo")}
        </InfoTip>
      </div>
      <table className="w-full text-sm tabular-nums">
        <caption className="sr-only">{t("scenarios")}</caption>
        <thead className="sr-only">
          <tr>
            <th scope="col">{tg("presetsLegend")}</th>
            <th scope="col">{tg("rate")}</th>
            <th scope="col">{t("kcalPerDay")}</th>
          </tr>
        </thead>
        <tbody>
          {comp.scenarios.map((s) => {
            const isSelected = s.id === selected;
            const low = s.target < bmr;
            return (
              <tr key={s.id} className={isSelected ? "bg-panel-ink/8 font-semibold" : "text-panel-ink/85"}>
                <th scope="row" className={`rounded-l-lg py-1.5 pl-2 text-left font-[inherit] ${isSelected ? "shadow-[inset_2px_0_0_var(--warm)]" : ""}`}>
                  {tg(`presets.${s.id}`)}
                  {isSelected && <span className="sr-only"> ({t("selected")})</span>}
                </th>
                <td className="py-1.5 pl-2 text-right whitespace-nowrap text-panel-ink-2">
                  {s.ratePct === 0 ? "" : t("perWeek", { rate: n.signedDec(s.ratePct, 2) })}
                  {s.capped && (
                    <>
                      <span aria-hidden="true" className="ml-0.5 text-panel-warm">
                        *
                      </span>
                      <span className="sr-only"> ({t("capped")})</span>
                    </>
                  )}
                </td>
                <td className={`rounded-r-lg py-1.5 pr-2 pl-3 text-right whitespace-nowrap ${low ? "text-panel-warm" : ""}`}>
                  {low && (
                    <>
                      <span aria-hidden="true" className="mr-1.5 inline-block size-1.5 rounded-full bg-warm align-middle" />
                      <span className="sr-only">({t("belowBmrShort")}) </span>
                    </>
                  )}
                  {n.kcal(s.target)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div aria-hidden="true" className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-panel-ink-2">
        {comp.scenarios.some((s) => s.capped) && (
          <span>
            <span className="text-panel-warm">*</span> {t("capped")}
          </span>
        )}
        {comp.scenarios.some((s) => s.target < bmr) && (
          <span className="flex items-center gap-1.5">
            <span className="inline-block size-1.5 rounded-full bg-warm" />
            {t("belowBmrShort")}
          </span>
        )}
      </div>
    </div>
  );
}

function DayTable({ comp }: { comp: Computation }) {
  const t = useTranslations("Tdee.results");
  const n = useNumberFormat();
  const d = comp.deeper!;
  const a = comp.adjustment;
  return (
    <div className="mt-6 border-t border-panel-line pt-4">
      <h3 className="caps mb-2 text-panel-ink-2">{t("dayTargets")}</h3>
      <table className="w-full text-sm tabular-nums">
        <caption className="sr-only">{t("dayTargets")}</caption>
        <thead>
          <tr className="text-panel-ink-2">
            <th scope="col" className="py-1 text-left font-normal">
              <span className="sr-only">{t("breakdown")}</span>
            </th>
            <th scope="col" className="py-1 text-right font-normal">
              {t("maintenance")}
            </th>
            <th scope="col" className="py-1 text-right font-normal">
              {t("target")}
            </th>
          </tr>
        </thead>
        <tbody>
          {(["rest", "gym", "cardio", "both"] as const).map((day) => (
            <tr key={day} className="border-t border-panel-line">
              <th scope="row" className="py-1.5 text-left font-normal">
                {t(`days.${day}`)}
              </th>
              <td className="py-1.5 text-right text-panel-ink-2">{n.kcal(d[day])}</td>
              <td className="py-1.5 text-right font-semibold">{n.kcal(d[day] + a)}</td>
            </tr>
          ))}
          <tr className="border-t border-panel-line">
            <th scope="row" className="py-1.5 text-left font-medium">
              {t("days.average")}
            </th>
            <td className="py-1.5 text-right text-panel-ink-2">{n.kcal(d.weeklyAverage)}</td>
            <td className="py-1.5 text-right font-semibold">{n.kcal(d.weeklyAverage + a)}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  const cls = strong ? "border-t border-panel-line pt-1.5 font-semibold" : "text-panel-ink-2";
  return (
    <>
      <dt className={cls}>{label}</dt>
      <dd className={`text-right ${cls} ${strong ? "" : "text-panel-ink"}`}>{value}</dd>
    </>
  );
}

/** Small floating summary on narrow screens, where the results panel sits below the form. */
export function MobileTargetBar({ comp, editing }: { comp: Computation; editing?: string | null }) {
  const t = useTranslations("Tdee.results");
  const n = useNumberFormat();
  if (comp.bmr === null || comp.maintenance === null) return null;
  return (
    <a
      href="#results"
      className="focus-ring fixed inset-x-4 bottom-4 z-30 flex items-center justify-between rounded-full bg-panel px-5 py-3 text-panel-ink shadow-[0_12px_32px_-12px_var(--panel-shadow)] lg:hidden"
    >
      <span className="caps flex items-center gap-2 text-panel-ink-2">
        {editing && (
          <span className="grid size-6 place-items-center rounded-full bg-warm font-display text-xs font-semibold text-[#161514] normal-case">
            <span aria-hidden="true">{editing}</span>
            <span className="sr-only">{t("stateChip", { id: editing })}</span>
          </span>
        )}
        {t("target")}
      </span>
      <span className="font-display text-xl font-semibold tracking-[-0.02em] tabular-nums">
        {n.kcal(comp.maintenance + comp.adjustment)} <span className="text-sm font-normal text-panel-ink-2">{t("kcalPerDay")}</span>
        <span aria-hidden="true" className="ml-2 text-panel-ink-2">↓</span>
      </span>
    </a>
  );
}
