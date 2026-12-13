"use client";

import { useOffline } from "next/offline";
import { useTranslations } from "next-intl";
import { useOptimistic, useRef, useState, useSyncExternalStore, useTransition } from "react";
import type { EditRequest } from "@/components/dashboard/weight/WeightForm";
import { Link, useRouter } from "@/i18n/navigation";
import type { EntryError } from "@/lib/diary/actions";
import { sumTotals } from "@/lib/foods/nutrients";
import { addDays, MIN_DAY, minuteToTime } from "@/lib/diary/day";
import type { EntryDTO } from "@/lib/diary/types";
import type { Sex } from "@/lib/tdee/bmr";
import type { UnitSystem } from "@/lib/tdee/units";
import type { WeightDTO } from "@/lib/weights/trend";
import { DayNav, dayHref } from "./DayNav";
import { DayOverview } from "./DayOverview";
import { EntryEditor } from "./EntryEditor";
import { BoltIcon, PlusIcon, ScaleIcon } from "./icons";
import { Timeline } from "./Timeline";
import { useTimeZoneCookie } from "./useTimeZoneCookie";
import { WeightSheet } from "./WeightSheet";

/** A change shown in the timeline before the server confirms it. */
export type DiaryOp = { type: "upsert"; entry: EntryDTO } | { type: "delete"; id: string };
type Result = { ok: true } | { ok: false; error: EntryError | "unauthenticated" | "not_found" };
/** Applies a change at once, runs the server call, and reports a failure (the change then rolls back). */
export type Mutate = (op: DiaryOp, call: () => Promise<Result>) => void;

type SheetState = { type: "entry"; entry: EntryDTO } | { type: "quick"; time: string } | { type: "weight"; time: string; edit: EditRequest | null } | null;

/** Horizontal travel (px) that counts as a swipe to the next or previous day. */
const SWIPE = 60;

const noop = () => () => {};
const clockNow = () => {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

export function Diary({
  day,
  today,
  nowMinute,
  timeZone,
  entries: serverEntries,
  goalKcal,
  weights,
  unit,
  defaultSex,
  weightParam,
}: {
  day: string;
  today: string;
  /** Minute of the day now, on the user's clock (as the server knows it). */
  nowMinute: number;
  /** The time zone the server used (from the cookie), null when it didn't know it yet. */
  timeZone: string | null;
  entries: EntryDTO[];
  goalKcal: number | null;
  weights: WeightDTO[];
  unit: UnitSystem;
  defaultSex: Sex;
  /** `?weight=`: "new" opens the weight sheet, a day opens it on that day's weigh-in. */
  weightParam: string | null;
}) {
  const t = useTranslations("Diary");
  const router = useRouter();
  const offline = useOffline();
  const [, startTransition] = useTransition();
  // Sheets render once hydrated: their default times are the reader's own clock.
  const hydrated = useSyncExternalStore(noop, () => true, () => false);

  useTimeZoneCookie(timeZone);

  const [entries, apply] = useOptimistic(serverEntries, (state: EntryDTO[], op: DiaryOp) => {
    const rest = state.filter((e) => e.id !== (op.type === "upsert" ? op.entry.id : op.id));
    if (op.type === "delete" || op.entry.day !== day) return rest;
    return [...rest, op.entry].sort((a, b) => a.minute - b.minute);
  });
  const [notice, setNotice] = useState<EntryError | "generic" | null>(null);

  const mutate: Mutate = (op, call) => {
    setNotice(null);
    startTransition(async () => {
      apply(op);
      try {
        const result = await call();
        if (!result.ok) setNotice(result.error);
      } catch {
        setNotice("generic");
      }
    });
  };

  const [sheet, setSheet] = useState<SheetState>(() => {
    if (!weightParam) return null;
    const w = weights.find((x) => x.date === weightParam);
    return { type: "weight", time: minuteToTime(nowMinute), edit: w ? { ...w, at: 0 } : null };
  });
  const closeSheet = () => {
    setSheet(null);
    // Opened from a link (?weight=): closing it shouldn't reopen it on reload.
    if (weightParam) {
      const url = new URL(window.location.href);
      url.searchParams.delete("weight");
      window.history.replaceState(null, "", url);
    }
  };

  // Which way the day changed, so the timeline slides in from that side.
  const [shown, setShown] = useState({ day, dir: "forward" });
  if (shown.day !== day) setShown({ day, dir: day < shown.day ? "back" : "forward" });

  const go = (delta: number) => {
    const target = addDays(day, delta);
    if (target > today || target < MIN_DAY) return;
    startTransition(() => router.push(dayHref(target, today), { scroll: false }));
  };
  const swipe = useRef<{ x: number; y: number } | null>(null);

  const totals = sumTotals(entries);
  const isToday = day === today;

  return (
    <div className="grid gap-5 pb-28 sm:pb-0">
      {offline && (
        <p role="status" className="rounded-2xl bg-field px-4 py-3 text-sm text-ink-2">
          {t("offline")}
        </p>
      )}

      <DayNav day={day} today={today} onPick={(d) => startTransition(() => router.push(dayHref(d, today), { scroll: false }))} />

      <div
        className="grid gap-6"
        style={{ touchAction: "pan-y" }}
        onPointerDown={(e) => {
          if (e.pointerType === "touch") swipe.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerUp={(e) => {
          const start = swipe.current;
          swipe.current = null;
          if (!start) return;
          const dx = e.clientX - start.x;
          const dy = e.clientY - start.y;
          if (Math.abs(dx) > SWIPE && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1);
        }}
        onPointerCancel={() => {
          swipe.current = null;
        }}
      >
        <p className="sr-only">{t("day.swipeHint")}</p>
        <DayOverview totals={totals} goalKcal={goalKcal} />

        <ActionBar
          logHref={{ pathname: "/diary/add", query: isToday ? {} : { date: day } }}
          onWeight={() => setSheet({ type: "weight", time: clockNow(), edit: null })}
          onQuick={() => setSheet({ type: "quick", time: clockNow() })}
        />

        <div role="alert" className="empty:hidden">
          {notice && <p className="rounded-2xl bg-alert-soft px-4 py-3 text-sm text-alert">{t(`errors.${notice}`)}</p>}
        </div>

        <section aria-labelledby="timeline-heading">
          <h2 id="timeline-heading" className="sr-only">
            {t("timeline.label")}
          </h2>
          <div key={day} data-dir={shown.dir} className="day-in">
            <Timeline entries={entries} nowMinute={isToday ? nowMinute : null} onOpen={(entry) => setSheet({ type: "entry", entry })} />
          </div>
        </section>
      </div>

      {hydrated && sheet?.type === "entry" && (
        <EntryEditor key={sheet.entry.id} entry={sheet.entry} today={today} defaultDate={day} defaultTime={minuteToTime(nowMinute)} mutate={mutate} onClosed={closeSheet} />
      )}
      {hydrated && sheet?.type === "quick" && <EntryEditor entry={null} today={today} defaultDate={day} defaultTime={sheet.time} mutate={mutate} onClosed={closeSheet} />}
      {hydrated && sheet?.type === "weight" && (
        <WeightSheet weights={weights} unit={unit} defaultSex={defaultSex} today={today} defaultTime={sheet.time} initialEdit={sheet.edit} onClosed={closeSheet} />
      )}
    </div>
  );
}

/**
 * The three ways to log: a tab bar at the bottom of the screen on phones, in reach of the thumb,
 * and a row under the day's totals from `sm` up.
 */
function ActionBar({ logHref, onWeight, onQuick }: { logHref: { pathname: "/diary/add"; query: Record<string, string> }; onWeight: () => void; onQuick: () => void }) {
  const t = useTranslations("Diary.actions");
  const side =
    "focus-ring flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-2xl px-3 text-xs font-medium text-ink-2 transition-colors hover:text-ink sm:min-h-11 sm:flex-row sm:gap-2 sm:rounded-full sm:border sm:border-line sm:px-5 sm:text-base sm:text-ink sm:hover:border-ink";
  return (
    <div
      role="group"
      aria-label={t("label")}
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper/85 px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-md sm:static sm:z-auto sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none"
    >
      <div className="mx-auto grid max-w-md grid-cols-[1fr_1.5fr_1fr] items-center gap-2 sm:mx-0 sm:flex sm:max-w-none sm:flex-wrap">
        <button type="button" aria-haspopup="dialog" onClick={onWeight} className={side}>
          <ScaleIcon />
          {t("weight")}
        </button>
        <Link
          href={logHref}
          className="focus-ring inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-ink px-5 font-medium text-paper shadow-[0_8px_24px_-12px_var(--panel-shadow)] transition-transform hover:-translate-y-0.5 motion-reduce:hover:translate-y-0 sm:order-first sm:min-h-11 sm:px-6"
        >
          <PlusIcon />
          {t("food")}
        </Link>
        <button type="button" aria-haspopup="dialog" onClick={onQuick} className={side}>
          <BoltIcon />
          {t("quick")}
        </button>
      </div>
    </div>
  );
}
