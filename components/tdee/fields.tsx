"use client";

import { useTranslations } from "next-intl";
import { useId, type ReactNode } from "react";
import type { FieldError } from "@/lib/tdee/compute";
import { InfoTip } from "./InfoTip";

export function useErrorMessage() {
  const t = useTranslations("Tdee.errors");
  return (error?: FieldError) =>
    !error ? undefined : error.kind === "required" ? t("required") : t("range", { min: error.min, max: error.max });
}

/** Spaced-capitals label row with an optional info button. */
function LabelRow({ children, info, field }: { children: ReactNode; info?: ReactNode; field: string }) {
  return (
    <div className="mb-2 flex min-h-5 items-center gap-2">
      {children}
      {info && <InfoTip field={field}>{info}</InfoTip>}
    </div>
  );
}

interface NumberFieldProps {
  label: string;
  unit?: string;
  value: string;
  onChange: (value: string) => void;
  error?: FieldError;
  info?: ReactNode;
  hint?: ReactNode;
  integer?: boolean;
  required?: boolean;
  className?: string;
}

/** Text input with decimal keyboard: accepts both "." and "," so it works in every locale. */
export function NumberField({ label, unit, value, onChange, error, info, hint, integer, required, className }: NumberFieldProps) {
  const id = useId();
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const message = useErrorMessage()(error);
  const describedBy = [hint ? hintId : null, message ? errorId : null].filter(Boolean).join(" ") || undefined;
  return (
    <div className={className}>
      <LabelRow info={info} field={label}>
        <label htmlFor={id} className="caps text-ink-2">
          {label}
          {unit && <span className="sr-only"> ({unit})</span>}
        </label>
      </LabelRow>
      <div className="relative">
        <input
          id={id}
          type="text"
          inputMode={integer ? "numeric" : "decimal"}
          autoComplete="off"
          value={value}
          required={required}
          aria-invalid={message ? true : undefined}
          aria-describedby={describedBy}
          onChange={(e) => onChange(e.target.value)}
          className="input"
          style={unit ? { paddingInlineEnd: `${Math.max(2.5, unit.length * 0.55 + 1.5)}rem` } : undefined}
        />
        {unit && (
          <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-sm text-ink-2">
            {unit}
          </span>
        )}
      </div>
      {hint && (
        <p id={hintId} className="mt-1.5 text-sm text-ink-2">
          {hint}
        </p>
      )}
      {message && (
        <p id={errorId} className="mt-1.5 text-sm font-medium text-alert">
          {message}
        </p>
      )}
    </div>
  );
}

interface RadioOption<T extends string> {
  value: T;
  label: ReactNode;
  description?: ReactNode;
  aside?: ReactNode;
}

interface RadioGroupProps<T extends string> {
  legend: string;
  name: string;
  value: T;
  options: RadioOption<T>[];
  onChange: (value: T) => void;
  info?: ReactNode;
  hint?: ReactNode;
  /** chips: pills in a row. cards: bordered options (stacked, or in a grid via `columns`). */
  variant?: "chips" | "cards";
  columns?: string;
  /** Tighter cards, for long vertical lists. */
  compact?: boolean;
  hideLegend?: boolean;
}

export function RadioGroup<T extends string>({
  legend,
  name,
  value,
  options,
  onChange,
  info,
  hint,
  variant = "chips",
  columns = "grid-cols-1",
  compact,
  hideLegend,
}: RadioGroupProps<T>) {
  const id = useId();
  return (
    <fieldset aria-describedby={hint ? `${id}-hint` : undefined} className="min-w-0">
      {/* The legend must stay the fieldset's first child; floating it lets the info button sit beside it. */}
      <legend className={hideLegend ? "sr-only" : "caps float-left mr-2 mb-2 leading-5 text-ink-2"}>{legend}</legend>
      {info && !hideLegend && <InfoTip field={legend}>{info}</InfoTip>}
      {hint && (
        <p id={`${id}-hint`} className="clear-left mb-2 text-sm text-ink-2">
          {hint}
        </p>
      )}
      <div className={`clear-left ${variant === "chips" ? "flex flex-wrap gap-2" : `grid gap-2 ${columns}`}`}>
        {options.map((o) => {
          const optionId = `${id}-${o.value}`;
          const input = (
            <input
              id={optionId}
              type="radio"
              name={name}
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
              className="sr-only"
            />
          );
          return variant === "chips" ? (
            <label key={o.value} htmlFor={optionId} className="chip text-sm font-medium">
              {input}
              {o.label}
              {o.aside && <span className="text-xs opacity-70">{o.aside}</span>}
            </label>
          ) : (
            <label key={o.value} htmlFor={optionId} className={compact ? "option option-compact" : "option"}>
              {input}
              <span className="dot" aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{o.label}</span>
                {o.description && <span className="block text-sm text-ink-2">{o.description}</span>}
              </span>
              {o.aside && <span className="shrink-0 text-sm text-ink-2 tabular-nums">{o.aside}</span>}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export function Checkbox({
  label,
  checked,
  onChange,
  info,
  tone = "paper",
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  info?: ReactNode;
  tone?: "paper" | "panel";
}) {
  const id = useId();
  return (
    <div className="flex items-center gap-3">
      <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className={tone === "panel" ? "checkbox checkbox-panel" : "checkbox"} />
      <label htmlFor={id} className="cursor-pointer font-medium">
        {label}
      </label>
      {info && (
        <InfoTip field={label} tone={tone}>
          {info}
        </InfoTip>
      )}
    </div>
  );
}

/** Numbered form section separated by a hairline rule. */
export function Section({ index, title, info, aside, children }: { index: number; title: string; info?: ReactNode; aside?: ReactNode; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="border-t border-line pt-6 pb-10 sm:pt-8">
      <div className="mb-6 flex flex-wrap items-baseline gap-x-4 gap-y-2">
        <span aria-hidden="true" className="font-mono text-sm text-ink-2 tabular-nums">
          {String(index).padStart(2, "0")}
        </span>
        <div className="flex items-center gap-2">
          <h2 id={id} className="font-display text-2xl font-semibold tracking-[-0.02em] sm:text-3xl">
            {title}
          </h2>
          {info && <InfoTip field={title}>{info}</InfoTip>}
        </div>
        {aside && <div className="ml-auto">{aside}</div>}
      </div>
      {children}
    </section>
  );
}

/** Inner group with a small caps legend and a hairline frame. */
export function Group({ legend, info, children }: { legend: string; info?: ReactNode; children: ReactNode }) {
  return (
    <fieldset className="min-w-0 rounded-[18px] border border-line p-4 sm:p-5">
      <legend className="float-left mr-2 mb-4 font-display text-lg font-semibold tracking-[-0.01em]">{legend}</legend>
      {info && <InfoTip field={legend}>{info}</InfoTip>}
      <div className="clear-left grid gap-5">{children}</div>
    </fieldset>
  );
}
