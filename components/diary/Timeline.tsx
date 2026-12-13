"use client";

import { useTranslations } from "next-intl";
import { Fragment } from "react";
import { groupByHour, type HourGap, type HourGroup } from "@/lib/diary/aggregate";
import type { EntryDTO } from "@/lib/diary/types";
import { FoodThumb } from "./FoodThumb";
import { useDiaryFormat } from "./format";

/**
 * The day, hour by hour: each hour with entries gets its totals, runs of empty hours between them
 * fold into one quiet line. There are no meals here, only times. On today, a line marks now.
 */
export function Timeline({ entries, nowMinute, onOpen }: { entries: EntryDTO[]; nowMinute: number | null; onOpen: (entry: EntryDTO) => void }) {
  const t = useTranslations("Diary");
  const f = useDiaryFormat();
  const groups = groupByHour(entries);

  if (groups.length === 0) {
    return (
      <div className="rounded-[24px] border border-dashed border-line p-6 text-center sm:p-8">
        <h3 className="font-display text-2xl font-semibold tracking-[-0.03em]">{t("timeline.empty.title")}</h3>
        <p className="mx-auto mt-2 max-w-sm text-ink-2">{t("timeline.empty.body")}</p>
      </div>
    );
  }

  const nowHour = nowMinute === null ? null : Math.floor(nowMinute / 60);
  // "Now" goes before the first hour after it (or last); never inside an hour's list.
  const nowIndex = nowHour === null ? -1 : groups.findIndex((g) => (g.type === "hour" ? g.hour > nowHour : g.from > nowHour));
  const nowAt = nowHour === null ? -1 : nowIndex === -1 ? groups.length : nowIndex;

  const nowLine = nowMinute !== null && (
    <li className="flex items-center gap-2 py-2 text-xs font-medium text-accent">
      <span aria-hidden="true" className="size-2 rounded-full bg-accent" />
      <span>
        {t("timeline.now")} · {f.time(nowMinute)}
      </span>
      <span aria-hidden="true" className="h-px flex-1 bg-accent/40" />
    </li>
  );

  return (
    <ol className="grid">
      {groups.map((group, i) => (
        <Fragment key={group.type === "hour" ? `h${group.hour}` : `g${group.from}`}>
          {i === nowAt && nowLine}
          {group.type === "hour" ? <Hour group={group} onOpen={onOpen} /> : <Gap gap={group} />}
        </Fragment>
      ))}
      {nowAt === groups.length && nowLine}
    </ol>
  );
}

function Hour({ group, onOpen }: { group: HourGroup<EntryDTO>; onOpen: (entry: EntryDTO) => void }) {
  const t = useTranslations("Diary");
  const f = useDiaryFormat();
  const { totals } = group;
  return (
    <li className="pt-4 first:pt-0">
      <div className="flex items-baseline justify-between gap-3 border-b border-line pb-2">
        <h3 className="font-display text-xl font-semibold tracking-[-0.02em] tabular-nums">{f.time(group.hour * 60)}</h3>
        <p className="text-right text-sm text-ink-2 tabular-nums">
          <span className="font-medium text-ink">{totals.kcal === null ? t("overview.unknown") : t("timeline.hourTotal", { kcal: f.kcal(totals.kcal) })}</span>
          <span className="hidden sm:inline"> · {f.macroLine(totals)}</span>
        </p>
      </div>
      <ul className="grid py-1">
        {group.entries.map((entry) => (
          <li key={entry.id}>
            <EntryRow entry={entry} onOpen={onOpen} />
          </li>
        ))}
      </ul>
    </li>
  );
}

function EntryRow({ entry, onOpen }: { entry: EntryDTO; onOpen: (entry: EntryDTO) => void }) {
  const t = useTranslations("Diary");
  const f = useDiaryFormat();
  const quick = entry.kind === "quick";
  const name = quick ? t("timeline.quickName") : (entry.name ?? t("timeline.quickName"));
  const detail = [
    f.time(entry.minute),
    !quick && entry.quantity !== null && entry.unit ? f.portion(entry.quantity, entry.unit) : null,
    entry.brand,
  ].filter(Boolean);

  return (
    <button
      type="button"
      aria-haspopup="dialog"
      disabled={entry.pending}
      onClick={() => onOpen(entry)}
      className="focus-ring -mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-2xl px-2 py-2.5 text-left transition-colors hover:bg-field disabled:opacity-60"
    >
      <FoodThumb imageUrl={entry.imageUrl} quick={quick} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{name}</span>
        <span className="block truncate text-sm text-ink-2 tabular-nums">{entry.pending ? t("timeline.saving") : detail.join(" · ")}</span>
      </span>
      <span className="flex-none text-right tabular-nums">
        <span className="block font-medium">
          {entry.kcal === null ? t("overview.unknown") : f.kcal(entry.kcal)}
          <span className="ml-1 text-sm font-normal text-ink-2">{t("units.kcal")}</span>
        </span>
        <span className="block text-xs text-ink-2">{f.macroLine(entry)}</span>
      </span>
    </button>
  );
}

function Gap({ gap }: { gap: HourGap }) {
  const t = useTranslations("Diary.timeline");
  return (
    <li className="flex items-center gap-3 py-3 text-xs text-ink-2/80">
      <span aria-hidden="true" className="h-px flex-1 border-t border-dashed border-line" />
      {t("gap", { count: gap.to - gap.from + 1 })}
      <span aria-hidden="true" className="h-px flex-1 border-t border-dashed border-line" />
    </li>
  );
}
