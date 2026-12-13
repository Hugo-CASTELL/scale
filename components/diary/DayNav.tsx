"use client";

import { useTranslations } from "next-intl";
import { useRef } from "react";
import { Link } from "@/i18n/navigation";
import { addDays, MIN_DAY } from "@/lib/diary/day";
import { useDiaryFormat } from "./format";
import { CalendarIcon, ChevronLeftIcon, ChevronRightIcon } from "./icons";

const roundButton =
  "focus-ring flex size-11 flex-none items-center justify-center rounded-full border border-line transition-colors hover:border-ink aria-disabled:pointer-events-none aria-disabled:opacity-40";

/** The diary's URL for a day: today's has no date, so it stays "today" when bookmarked. */
export const dayHref = (day: string, today: string) => (day === today ? { pathname: "/diary" as const } : { pathname: "/diary" as const, query: { date: day } });

/**
 * Previous and next day, the day's name (opening a date picker), and a way back to today. The
 * diary goes no further than today: nothing is logged ahead.
 */
export function DayNav({ day, today, onPick }: { day: string; today: string; onPick: (day: string) => void }) {
  const t = useTranslations("Diary.day");
  const f = useDiaryFormat();
  const pickerRef = useRef<HTMLInputElement>(null);
  const isToday = day === today;
  const prev = addDays(day, -1);
  const next = addDays(day, 1);

  return (
    <nav aria-label={t("label")} className="flex items-center gap-2">
      {day > MIN_DAY ? (
        <Link href={dayHref(prev, today)} className={roundButton} scroll={false}>
          <ChevronLeftIcon />
          <span className="sr-only">{t("previous")}</span>
        </Link>
      ) : (
        <span aria-disabled="true" className={roundButton}>
          <ChevronLeftIcon />
        </span>
      )}

      <div className="relative flex min-w-0 flex-1 justify-center">
        <button
          type="button"
          onClick={() => {
            const input = pickerRef.current;
            if (!input) return;
            try {
              input.showPicker();
            } catch {
              input.focus();
            }
          }}
          className="focus-ring inline-flex min-h-11 max-w-full items-center gap-2 rounded-full px-4 font-display text-xl font-semibold tracking-[-0.02em] hover:bg-field"
        >
          <span className="truncate first-letter:uppercase">{f.dayLabel(day, today)}</span>
          <CalendarIcon className="size-4 flex-none text-ink-2" />
          <span className="sr-only">. {t("pick")}</span>
        </button>
        <input
          ref={pickerRef}
          type="date"
          tabIndex={-1}
          aria-label={t("pick")}
          min={MIN_DAY}
          max={today}
          value={day}
          onChange={(e) => e.target.value && onPick(e.target.value > today ? today : e.target.value)}
          className="pointer-events-none absolute inset-x-0 bottom-0 h-0 w-full opacity-0"
        />
      </div>

      {!isToday && (
        <Link href={dayHref(today, today)} scroll={false} className="focus-ring inline-flex min-h-11 flex-none items-center rounded-full border border-line px-4 text-sm font-medium hover:border-ink">
          {t("today")}
        </Link>
      )}
      {isToday ? (
        <span aria-disabled="true" className={roundButton}>
          <ChevronRightIcon />
        </span>
      ) : (
        <Link href={dayHref(next, today)} className={roundButton} scroll={false}>
          <ChevronRightIcon />
          <span className="sr-only">{t("next")}</span>
        </Link>
      )}
    </nav>
  );
}
