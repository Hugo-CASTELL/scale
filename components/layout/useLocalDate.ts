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
  const timeZone = useSyncExternalStore(noop, browserTimeZone, () => "UTC");
  return (iso: string) => format.dateTime(new Date(iso), { dateStyle: "medium", timeZone });
}
