/**
 * Renders the app icons (PWA manifest, Apple touch icon, tab icon) as PNGs. Run once, commit the
 * output: `pnpm icons:generate`. The mark echoes the header wordmark: an ink "s" and a teal dot
 * on the paper ground, in Bricolage Grotesque bold (fetched from Google Fonts; falls back to the
 * font bundled with next/og when offline).
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createElement as h } from "react";
import { ImageResponse } from "next/og.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

/* app/globals.css :root */
const PAPER = "#f8f5ee";
const INK = "#161514";
const ACCENT = "#0f7a77";

async function loadFont() {
  try {
    // A user agent without woff2 support gets a TrueType file, which the renderer reads.
    const css = await (
      await fetch("https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@700", {
        headers: { "User-Agent": "Mozilla/4.0" },
      })
    ).text();
    const url = css.match(/src:\s*url\(([^)]+)\)/)?.[1];
    if (!url) throw new Error("no font URL in the stylesheet");
    return { name: "Bricolage Grotesque", data: await (await fetch(url)).arrayBuffer() };
  } catch (error) {
    console.warn(`Bricolage Grotesque unavailable (${error.message}); using the bundled font.`);
    const data = await readFile(join(root, "node_modules/next/dist/compiled/@vercel/og/Geist-Regular.ttf"));
    return { name: "Geist", data };
  }
}

/** `scale` is the glyph height as a share of the canvas: smaller for maskable icons (80% safe zone). */
function mark(size, scale, fontName) {
  const fontSize = Math.round(size * scale);
  return h(
    "div",
    {
      style: {
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: PAPER,
        fontFamily: fontName,
        fontWeight: 700,
        fontSize,
        letterSpacing: "-0.04em",
        lineHeight: 1,
        // Optical centring: the x-height glyph sits low in its line box.
        paddingBottom: Math.round(fontSize * 0.12),
      },
    },
    h("span", { style: { color: INK } }, "s"),
    h("span", { style: { color: ACCENT } }, "."),
  );
}

const OUTPUTS = [
  { file: "public/icons/icon-192.png", size: 192, scale: 0.78 },
  { file: "public/icons/icon-512.png", size: 512, scale: 0.78 },
  { file: "public/icons/icon-maskable-512.png", size: 512, scale: 0.56 },
  { file: "app/apple-icon.png", size: 180, scale: 0.7 },
  { file: "app/icon.png", size: 48, scale: 0.9 },
];

const font = await loadFont();
for (const { file, size, scale } of OUTPUTS) {
  const image = new ImageResponse(mark(size, scale, font.name), {
    width: size,
    height: size,
    fonts: [{ name: font.name, data: font.data, weight: 700, style: "normal" }],
  });
  const path = join(root, file);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, Buffer.from(await image.arrayBuffer()));
  console.log(`${file} (${size}×${size})`);
}
