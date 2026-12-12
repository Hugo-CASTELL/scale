"use client";

import { useTranslations } from "next-intl";
import { useId, useRef, type KeyboardEvent } from "react";
import { ACTIVITY_LEVELS, INTENSITIES, QUICK_MULTIPLIERS, STEP_LEVELS } from "@/lib/tdee/constants";
import { MODES, QUICK_BY, type Mode, type QuickBy, type SessionInput } from "@/lib/tdee/state";
import { Checkbox, Group, NumberField, RadioGroup, Section } from "./fields";
import { InfoTip } from "./InfoTip";
import type { SectionProps } from "./types";
import { useNumberFormat } from "./useNumberFormat";

export function ActivityModeTabs(props: SectionProps) {
  const { state, update } = props;
  const t = useTranslations("Tdee.activity");
  const id = useId();
  const tabRefs = useRef<Record<Mode, HTMLButtonElement | null>>({ quick: null, refined: null, deeper: null });

  const select = (mode: Mode, focus = false) => {
    update((s) => ({ ...s, mode }));
    if (focus) tabRefs.current[mode]?.focus();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    const i = MODES.indexOf(state.mode);
    const next: Record<string, number> = {
      ArrowRight: (i + 1) % MODES.length,
      ArrowLeft: (i - 1 + MODES.length) % MODES.length,
      Home: 0,
      End: MODES.length - 1,
    };
    if (e.key in next) {
      e.preventDefault();
      select(MODES[next[e.key]], true);
    }
  };

  return (
    <Section index={2} title={t("legend")}>
      <div
        role="tablist"
        aria-label={t("tabsLabel")}
        className="mb-5 inline-flex w-full gap-1 rounded-full border border-line bg-field p-1 sm:w-auto"
      >
        {MODES.map((mode) => {
          const selected = state.mode === mode;
          return (
            <button
              key={mode}
              ref={(el) => {
                tabRefs.current[mode] = el;
              }}
              type="button"
              role="tab"
              id={`${id}-tab-${mode}`}
              aria-selected={selected}
              aria-controls={`${id}-panel-${mode}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => select(mode)}
              onKeyDown={onKeyDown}
              className="min-h-10 flex-1 rounded-full px-5 py-2 text-sm font-medium text-ink-2 transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink aria-selected:bg-ink aria-selected:text-paper sm:flex-none"
            >
              {t(`modes.${mode}.tab`)}
            </button>
          );
        })}
      </div>
      {MODES.map((mode) => (
        <div key={mode} role="tabpanel" id={`${id}-panel-${mode}`} aria-labelledby={`${id}-tab-${mode}`} hidden={state.mode !== mode}>
          <div className="mb-6 flex items-center gap-2">
            <p className="text-ink-2">{t(`modes.${mode}.summary`)}</p>
            <InfoTip field={t(`modes.${mode}.tab`)}>{t(`modes.${mode}.info`)}</InfoTip>
          </div>
          {state.mode === mode &&
            (mode === "quick" ? <QuickMode {...props} /> : mode === "refined" ? <RefinedMode {...props} /> : <DeeperMode {...props} />)}
        </div>
      ))}
    </Section>
  );
}

function QuickMode({ state, update, comp }: SectionProps) {
  const t = useTranslations("Tdee.activity.quick");
  return (
    <div className="grid gap-5">
      <RadioGroup<QuickBy>
        legend={t("by.legend")}
        name="quickBy"
        value={state.quickBy}
        onChange={(quickBy) => update((s) => ({ ...s, quickBy }))}
        options={QUICK_BY.map((by) => ({ value: by, label: t(`by.${by}`) }))}
      />
      {state.quickBy === "steps" ? <QuickBySteps state={state} update={update} comp={comp} /> : <QuickByLevel state={state} update={update} comp={comp} />}
    </div>
  );
}

function QuickByLevel({ state, update }: SectionProps) {
  const t = useTranslations("Tdee.activity.quick");
  const n = useNumberFormat();
  return (
    <RadioGroup
      legend={t("legend")}
      name="level"
      variant="cards"
      value={state.level}
      onChange={(level) => update((s) => ({ ...s, level }))}
      info={t("info")}
      options={ACTIVITY_LEVELS.map((level) => ({
        value: level,
        label: t(`levels.${level}.label`),
        description: t(`levels.${level}.description`),
        aside: t("multiplier", { value: n.dec(QUICK_MULTIPLIERS[level], 3) }),
      }))}
    />
  );
}

/** Steps typed in, level derived: the levels are listed with their step ranges, the matching one marked. */
function QuickBySteps({ state, update, comp }: SectionProps) {
  const t = useTranslations("Tdee");
  const n = useNumberFormat();
  const listId = useId();
  return (
    <div className="grid gap-4">
      <NumberField
        className="sm:max-w-[calc((100%-1.5rem)/2)]"
        label={t("activity.steps.label")}
        unit={t("units.steps")}
        integer
        value={state.steps}
        onChange={(steps) => update((s) => ({ ...s, steps }))}
        error={comp.errors.steps}
        info={t("activity.quick.stepsInfo")}
      />
      <div>
        <p id={listId} className="caps mb-2 text-ink-2">
          {t("activity.quick.stepsLevels")}
        </p>
        <ul aria-labelledby={listId} className="grid gap-2">
          {STEP_LEVELS.map(({ level, minSteps }, i) => {
            const next = STEP_LEVELS[i + 1];
            const current = comp.quickLevel === level;
            return (
              <li
                key={level}
                aria-current={current ? "true" : undefined}
                className={`flex items-center gap-3.5 rounded-xl border px-3.5 py-2 ${current ? "border-ink bg-field shadow-[inset_0_0_0_1px_var(--ink)]" : "border-line text-ink-2"}`}
              >
                <span className="min-w-0 flex-1">
                  <span className={`block font-medium ${current ? "text-ink" : ""}`}>{t(`activity.quick.levels.${level}.label`)}</span>
                  <span className="block text-sm">
                    {next
                      ? t("activity.quick.stepsRange", { min: minSteps, max: next.minSteps })
                      : t("activity.quick.stepsOpen", { min: minSteps })}
                  </span>
                </span>
                <span className="shrink-0 text-sm tabular-nums">{t("activity.quick.multiplier", { value: n.dec(QUICK_MULTIPLIERS[level], 3) })}</span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

function RefinedMode({ state, update, comp }: SectionProps) {
  const t = useTranslations("Tdee");
  const n = useNumberFormat();
  return (
    <div className="grid gap-6">
      <NumberField
        className="sm:max-w-[calc((100%-1.5rem)/2)]"
        label={t("activity.steps.label")}
        unit={t("units.steps")}
        integer
        value={state.steps}
        onChange={(steps) => update((s) => ({ ...s, steps }))}
        error={comp.errors.steps}
        info={t("activity.steps.info", { perThousand: comp.stepsPer1000 === null ? "–" : n.kcal(comp.stepsPer1000) })}
        hint={comp.refined ? t("activity.steps.result", { kcal: n.kcal(comp.refined.steps) }) : undefined}
      />
      <SessionFields kind="gym" state={state} update={update} comp={comp} />
      <SessionFields kind="cardio" state={state} update={update} comp={comp} />
    </div>
  );
}

function SessionFields({ kind, state, update, comp }: SectionProps & { kind: "gym" | "cardio" }) {
  const t = useTranslations("Tdee");
  const n = useNumberFormat();
  const input = state[kind];
  const result = comp.sessions[kind];
  const set = (patch: Partial<SessionInput>) => update((s) => ({ ...s, [kind]: { ...s[kind], ...patch } }));
  const legend = t(`activity.session.${kind}`);
  return (
    <Group legend={legend}>
      <div className="grid gap-5 sm:grid-cols-2">
        <NumberField
          label={t("activity.session.perWeek")}
          unit={t("units.perWeek")}
          integer
          value={input.perWeek}
          onChange={(perWeek) => set({ perWeek })}
          error={comp.errors[`${kind}.perWeek`]}
          info={t("activity.session.perWeekInfo")}
          hint={result.perDay !== null ? t("activity.session.weekly", { kcal: n.kcal(result.perDay) }) : undefined}
        />
        <NumberField
          label={t("activity.session.duration")}
          unit={t("units.minutes")}
          integer
          value={input.minutes}
          onChange={(minutes) => set({ minutes })}
          error={comp.errors[`${kind}.minutes`]}
          info={t("activity.session.durationInfo")}
          hint={result.estimate !== null ? t("activity.session.estimate", { kcal: n.kcal(result.estimate) }) : undefined}
        />
      </div>
      <RadioGroup
        legend={t("activity.session.intensity")}
        name={`${kind}-intensity`}
        value={input.intensity}
        onChange={(intensity) => set({ intensity })}
        info={t("activity.session.intensityInfo")}
        options={INTENSITIES.map((i) => ({ value: i, label: t(`activity.session.intensities.${i}`) }))}
      />
      <Checkbox
        label={t("activity.session.useOverride")}
        checked={input.useOverride}
        onChange={(useOverride) => set({ useOverride })}
        info={t("activity.session.overrideInfo")}
      />
      {input.useOverride && (
        <NumberField
          label={t("activity.session.overrideLabel")}
          unit={t("units.kcal")}
          integer
          value={input.kcal}
          onChange={(kcal) => set({ kcal })}
          error={comp.errors[`${kind}.kcal`]}
          className="sm:max-w-[calc((100%-1.25rem)/2)]"
        />
      )}
    </Group>
  );
}

function DeeperMode({ state, update, comp }: SectionProps) {
  const t = useTranslations("Tdee");
  const n = useNumberFormat();
  const d = state.deeper;
  const set = (patch: Partial<typeof d>) => update((s) => ({ ...s, deeper: { ...s.deeper, ...patch } }));
  const est = (v: number | null) => (v === null ? "–" : n.kcal(v));
  return (
    <div className="grid gap-6">
      <NumberField
        className="sm:max-w-[calc((100%-1.5rem)/2)]"
        label={t("activity.steps.minLabel")}
        unit={t("units.steps")}
        integer
        value={d.minSteps}
        onChange={(minSteps) => set({ minSteps })}
        error={comp.errors["deeper.minSteps"]}
        info={t("activity.steps.minInfo", { perThousand: est(comp.stepsPer1000) })}
      />
      <div className="grid gap-6 sm:grid-cols-2">
        <NumberField
          label={t("activity.deeper.gymKcal")}
          unit={t("units.kcal")}
          integer
          value={d.gymKcal}
          onChange={(gymKcal) => set({ gymKcal })}
          error={comp.errors["deeper.gymKcal"]}
          info={t("activity.deeper.gymKcalInfo", { estimate: est(comp.deeperEstimates.gym) })}
        />
        <NumberField
          label={t("activity.deeper.cardioKcal")}
          unit={t("units.kcal")}
          integer
          value={d.cardioKcal}
          onChange={(cardioKcal) => set({ cardioKcal })}
          error={comp.errors["deeper.cardioKcal"]}
          info={t("activity.deeper.cardioKcalInfo", { estimate: est(comp.deeperEstimates.cardio) })}
        />
      </div>
      <Group legend={t("activity.deeper.daysLegend")} info={t("activity.deeper.daysInfo")}>
        <div className="grid gap-5 sm:grid-cols-3">
          {(["gymDays", "cardioDays", "bothDays"] as const).map((key) => (
            <NumberField
              key={key}
              label={t(`activity.deeper.${key}`)}
              unit={t("units.daysPerWeek")}
              integer
              value={d[key]}
              onChange={(value) => set({ [key]: value })}
              error={comp.errors[`deeper.${key}`]}
            />
          ))}
        </div>
        {comp.deeper && (
          <p className="text-sm text-ink-2">
            {comp.deeper.overbooked
              ? t("activity.deeper.overbooked", { count: comp.deeper.activeDays })
              : t("activity.deeper.restDays", { count: comp.deeper.restDays })}
          </p>
        )}
      </Group>
    </div>
  );
}
