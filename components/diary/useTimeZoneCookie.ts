"use client";

import { useEffect } from "react";
import { useRouter } from "@/i18n/navigation";
import { TZ_COOKIE } from "@/lib/diary/day";

/**
 * Tells the server the reader's time zone (a cookie), so it knows which day "today" is, and
 * reloads the page's data when it used another one.
 */
export function useTimeZoneCookie(serverZone: string | null) {
  const router = useRouter();
  useEffect(() => {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (zone && zone !== serverZone) {
      document.cookie = `${TZ_COOKIE}=${encodeURIComponent(zone)}; path=/; max-age=31536000; samesite=lax`;
      router.refresh();
    }
  }, [serverZone, router]);
}
