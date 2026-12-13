import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import manifest from "../../app/manifest";
import { LOCALES } from "../../i18n/routing";
import { PAPER_LIGHT } from "./brand";

const root = join(__dirname, "..", "..");
const m = manifest();

describe("web app manifest", () => {
  it("points every icon at a file in public/", () => {
    const icons = [...(m.icons ?? []), ...(m.shortcuts ?? []).flatMap((s) => s.icons ?? [])];
    for (const icon of icons) expect(existsSync(join(root, "public", icon.src)), icon.src).toBe(true);
  });

  it("has the icons browsers need to install the app", () => {
    const any = (m.icons ?? []).filter((i) => (i.purpose ?? "any") === "any").map((i) => i.sizes);
    expect(any).toEqual(expect.arrayContaining(["192x192", "512x512"]));
    expect(m.icons?.some((i) => i.purpose === "maskable")).toBe(true);
  });

  it("uses locale-free URLs that reach real pages (the proxy adds the user's locale)", () => {
    const localePrefix = new RegExp(`^/(${LOCALES.join("|")})(/|$)`);
    for (const url of [m.start_url, ...(m.shortcuts ?? []).map((s) => s.url)]) {
      expect(url).toMatch(/^\//);
      expect(url).not.toMatch(localePrefix);
    }
    for (const { url } of m.shortcuts ?? []) {
      expect(existsSync(join(root, "app", "[locale]", url, "page.tsx")), url).toBe(true);
    }
  });

  it("is tinted like the paper", () => {
    expect(m.theme_color).toBe(PAPER_LIGHT);
    expect(m.background_color).toBe(PAPER_LIGHT);
  });
});

describe("service worker", () => {
  const sw = readFileSync(join(root, "public", "sw.js"), "utf8");

  it("precaches an offline page that exists", () => {
    expect(sw).toContain('"/offline.html"');
    expect(existsSync(join(root, "public", "offline.html"))).toBe(true);
  });
});
