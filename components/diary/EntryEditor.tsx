"use client";

import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { deleteEntryAction, duplicateEntryAction, quickLogAction, updateEntryAction } from "@/lib/diary/actions";
import { minuteToTime } from "@/lib/diary/day";
import { parsePortion, parseQuickInput, parseWhen } from "@/lib/diary/input";
import type { EntryDTO } from "@/lib/diary/types";
import { portionUnits, resolveAmount, scaleProfile, type MacroTotals, type PortionUnit } from "@/lib/foods/nutrients";
import type { Mutate } from "./Diary";
import { FormError, PortionFields, primaryButton, secondaryButton, TotalsPreview, WhenFields } from "./fields";
import { FoodThumb } from "./FoodThumb";
import { useDiaryFormat } from "./format";
import { NutritionTable } from "./NutritionTable";
import { Sheet } from "./Sheet";

type LocalError = "date" | "time" | "quantity" | "empty" | keyof MacroTotals;

const numberText = (v: number | null) => (v === null ? "" : String(v));

/**
 * Opens on a diary entry (food or quick) to change its time and portion or totals, duplicate it
 * or delete it; with no entry, it is the quick log's form. Input is checked here first, then the
 * sheet closes at once: the change shows in the timeline right away and is confirmed by the server
 * (a failure is reported by the diary).
 */
export function EntryEditor({
  entry,
  today,
  defaultDate,
  defaultTime,
  mutate,
  onClosed,
}: {
  /** The entry to edit; null for a new quick entry. */
  entry: EntryDTO | null;
  today: string;
  /** Where a new quick entry goes by default. */
  defaultDate: string;
  defaultTime: string;
  mutate: Mutate;
  onClosed: () => void;
}) {
  const t = useTranslations("Diary");
  const f = useDiaryFormat();
  const errorId = useId();
  const isQuick = !entry || entry.kind === "quick";

  const [open, setOpen] = useState(true);
  // Generated once per opening: the same submission can't be logged twice.
  const [clientId] = useState(() => crypto.randomUUID());
  const [date, setDate] = useState(entry?.day ?? defaultDate);
  const [time, setTime] = useState(entry ? minuteToTime(entry.minute) : defaultTime);
  const [quantity, setQuantity] = useState(numberText(entry?.quantity ?? null));
  const [unit, setUnit] = useState<PortionUnit>(entry?.unit ?? entry?.basis ?? "g");
  const [quick, setQuick] = useState({
    kcal: numberText(entry?.kcal ?? null),
    protein: numberText(entry?.protein ?? null),
    carbs: numberText(entry?.carbs ?? null),
    fat: numberText(entry?.fat ?? null),
  });
  const [error, setError] = useState<LocalError | null>(null);
  const [confirming, setConfirming] = useState(false);

  // Live recalculation from the entry's own snapshot (never today's catalogue).
  const per100 = entry?.per100 ?? null;
  const basis = entry?.basis ?? "g";
  const units = portionUnits(basis, entry?.servingSize ?? null);
  const portion = parsePortion({ quantity, unit });
  const amount = portion.ok ? resolveAmount(portion.quantity, portion.unit, entry?.servingSize ?? null) : null;
  const scaled = per100 && amount !== null ? scaleProfile(per100, amount) : null;
  const parsedQuick = parseQuickInput(quick);
  const totals: MacroTotals = isQuick
    ? parsedQuick.ok
      ? parsedQuick.totals
      : { kcal: null, protein: null, carbs: null, fat: null }
    : (scaled ?? { kcal: null, protein: null, carbs: null, fat: null });

  /** The entry as it will be once saved, to show it before the server confirms; null if the input is wrong. */
  function draft(id: string): EntryDTO | null {
    const when = parseWhen({ date, time }, new Date());
    const problem: LocalError | null = !when.ok
      ? when.error
      : isQuick
        ? parsedQuick.ok
          ? null
          : parsedQuick.error
        : !portion.ok || amount === null || !scaled
          ? "quantity"
          : null;
    setError(problem);
    if (problem || !when.ok) return null;
    const base: EntryDTO = entry ?? {
      id,
      kind: "quick",
      day: when.day,
      minute: when.minute,
      foodId: null,
      name: null,
      brand: null,
      imageUrl: null,
      basis: null,
      quantity: null,
      unit: null,
      amount: null,
      servingSize: null,
      per100: null,
      ...totals,
    };
    return {
      ...base,
      id,
      day: when.day,
      minute: when.minute,
      ...(isQuick ? {} : { quantity: portion.ok ? portion.quantity : null, unit, amount }),
      kcal: totals.kcal,
      protein: totals.protein,
      carbs: totals.carbs,
      fat: totals.fat,
      pending: true,
    };
  }

  const input = { date, time, quantity, unit, ...quick };

  function save() {
    const next = draft(entry?.id ?? `pending-${clientId}`);
    if (!next) return;
    if (entry) mutate({ type: "upsert", entry: next }, () => updateEntryAction({ id: entry.id, ...input }));
    else mutate({ type: "upsert", entry: next }, () => quickLogAction({ clientId, ...input }));
    setOpen(false);
  }

  function duplicate() {
    if (!entry) return;
    const next = draft(`pending-${clientId}`);
    if (!next) return;
    mutate({ type: "upsert", entry: next }, () => duplicateEntryAction({ id: entry.id, clientId, ...input }));
    setOpen(false);
  }

  function remove() {
    if (!entry) return;
    mutate({ type: "delete", id: entry.id }, () => deleteEntryAction(entry.id));
    setOpen(false);
  }

  const name = entry ? (entry.kind === "quick" ? t("timeline.quickName") : (entry.name ?? t("timeline.quickName"))) : t("quick.title");
  const message = error ? t(`errors.${error}`) : null;

  const footer = confirming ? (
    <div className="flex flex-wrap items-center justify-end gap-3">
      <p className="mr-auto text-sm font-medium">{t("editor.confirmDelete")}</p>
      <button type="button" onClick={() => setConfirming(false)} className={secondaryButton}>
        {t("editor.cancel")}
      </button>
      <button type="button" onClick={remove} className="focus-ring inline-flex min-h-11 items-center justify-center rounded-full bg-alert px-5 font-medium text-paper">
        {t("editor.confirm")}
      </button>
    </div>
  ) : (
    <div className="flex flex-wrap items-center gap-3">
      {entry && (
        <button type="button" onClick={() => setConfirming(true)} className="focus-ring mr-auto inline-flex min-h-11 items-center rounded-full px-3 font-medium text-alert hover:bg-alert-soft">
          {t("editor.delete")}
        </button>
      )}
      <div className="ml-auto flex gap-2">
        {entry && (
          <button type="button" onClick={duplicate} className={secondaryButton}>
            {t("editor.duplicate")}
          </button>
        )}
        <button type="submit" form={errorId + "form"} className={primaryButton}>
          {entry ? t("editor.save") : t("quick.submit")}
        </button>
      </div>
    </div>
  );

  return (
    <Sheet
      open={open}
      onClose={onClosed}
      title={
        <>
          {name}
          {entry?.brand && <span className="mt-0.5 block font-sans text-sm font-normal tracking-normal text-ink-2">{entry.brand}</span>}
        </>
      }
      aside={entry && <FoodThumb imageUrl={entry.imageUrl} quick={entry.kind === "quick"} />}
      footer={footer}
    >
      <form
        id={errorId + "form"}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
        className="grid gap-5"
      >
        {!entry && <p className="text-ink-2">{t("quick.intro")}</p>}

        {isQuick ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {(["kcal", "protein", "carbs", "fat"] as const).map((key) => (
              <QuickField
                key={key}
                label={t(`quick.${key}`)}
                unit={key === "kcal" ? t("units.kcal") : t("units.g")}
                value={quick[key]}
                onChange={(v) => setQuick((q) => ({ ...q, [key]: v }))}
                invalid={error === key || error === "empty"}
                errorId={errorId}
              />
            ))}
          </div>
        ) : (
          <PortionFields
            quantity={quantity}
            unit={unit}
            units={units}
            servingHint={entry?.servingSize ? t("editor.serving", { size: f.quantity(entry.servingSize), unit: t(`units.${basis}`) }) : null}
            onQuantity={setQuantity}
            onUnit={setUnit}
            invalid={error === "quantity"}
            errorId={errorId}
          />
        )}

        <WhenFields date={date} time={time} today={today} onDate={setDate} onTime={setTime} invalid={error === "date" || error === "time" ? error : null} errorId={errorId} />

        <FormError id={errorId} message={message} />

        {!isQuick && <TotalsPreview totals={totals} label={t("editor.portion")} />}
        {entry && <p className="-mt-2 text-xs text-ink-2">{t("editor.duplicateHint")}</p>}

        {!isQuick && per100 && (
          <details className="group rounded-[20px] border border-line">
            <summary className="focus-ring flex min-h-11 cursor-pointer list-none items-center justify-between rounded-[20px] px-4 font-medium">
              {t("editor.nutrition")}
              <span aria-hidden="true" className="text-ink-2 transition-transform group-open:rotate-180">
                ⌄
              </span>
            </summary>
            <div className="px-4 pb-4">
              <NutritionTable per100={per100} portion={scaled} basis={basis} />
              <p className="mt-3 text-xs text-ink-2">{t("editor.snapshotNote")}</p>
            </div>
          </details>
        )}
      </form>
    </Sheet>
  );
}

function QuickField({
  label,
  unit,
  value,
  onChange,
  invalid,
  errorId,
}: {
  label: string;
  unit: string;
  value: string;
  onChange: (value: string) => void;
  invalid: boolean;
  errorId: string;
}) {
  const id = useId();
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="caps text-ink-2">
        {label}
      </label>
      <div className="relative mt-1.5">
        <input
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={invalid}
          aria-describedby={invalid ? errorId : undefined}
          className="input pr-12"
        />
        <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-sm text-ink-2">
          {unit}
        </span>
      </div>
    </div>
  );
}
