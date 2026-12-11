"use client";

import { useFormatter } from "next-intl";
import { useSyncExternalStore } from "react";

const noop = () => () => {};
const browserTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/**
 * Formats dates in the reader's time zone. The server (which doesn't know it) and hydration use
 * UTC, then the browser's zone takes over, so there's never a hydration mismatch.
 */
export function useLocalDate() {
  const format = useFormatter();
  const timeZone = useTimeZone();
  return (iso: string) => format.dateTime(new Date(iso), { dateStyle: "medium", timeZone });
}

/** The reader's time zone; "UTC" on the server and during hydration (see useLocalDate). */
export function useTimeZone() {
  return useSyncExternalStore(noop, browserTimeZone, () => "UTC");
}
