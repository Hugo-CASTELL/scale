import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { LOCALES } from "./i18n/routing";

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

const nextConfig: NextConfig = {
  /* Development only: lets a phone on the home network load the dev server by the PC's address. */
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*"],
  /* The guided journey's stable entry: the home page links here, wherever the journey starts. */
  async redirects() {
    const locale = `/:locale(${LOCALES.join("|")})`;
    return [
      { source: `${locale}/plan`, destination: "/:locale/quiz/calories", permanent: false },
      /* The weight-only quick log became the diary (installed apps and bookmarks still open /log). */
      { source: `${locale}/log`, destination: "/:locale/diary", permanent: true },
    ];
  },
  /* The service worker must never be served stale, or a fixed bug would linger on installed apps. */
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        ],
      },
    ];
  },
  experimental: {
    agentFeedback: true,
    /* Detects lost connections and retries Server Actions once back online (diary writes are idempotent). */
    useOffline: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default withNextIntl(nextConfig);
