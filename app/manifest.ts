import type { MetadataRoute } from "next";
import { APP_NAME, PAPER_LIGHT } from "../lib/pwa/brand";
import en from "../messages/en.json";

/**
 * Web app manifest (served at /manifest.webmanifest). One file for every language: URLs carry no
 * locale, so the proxy sends each user to theirs (NEXT_LOCALE cookie, then Accept-Language).
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: APP_NAME,
    short_name: APP_NAME,
    description: en.Metadata.homeDescription,
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: PAPER_LIGHT,
    theme_color: PAPER_LIGHT,
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Quick log", url: "/log", icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }] },
      { name: "Dashboard", url: "/dashboard", icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }] },
    ],
  };
}
