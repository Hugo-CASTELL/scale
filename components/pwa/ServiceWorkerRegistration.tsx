"use client";

import { useEffect } from "react";

/**
 * Registers public/sw.js in production builds. In development it removes any worker left by a
 * local `next start`, so stale cached assets never get in the way of hot reloading.
 */
export function ServiceWorkerRegistration() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    if (process.env.NODE_ENV === "production") {
      // Installability and the offline page are extras: a failed registration must not break the page.
      navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {});
    } else {
      navigator.serviceWorker
        .getRegistrations()
        .then((registrations) => Promise.all(registrations.map((registration) => registration.unregister())))
        .catch(() => {});
    }
  }, []);

  return null;
}
