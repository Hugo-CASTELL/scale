/**
 * Text as food search compares it: lowercase, without accents or punctuation, so "Lait demi-écrémé",
 * "LAIT DEMI ECREME" and "lait demi écrémé" are one and the same. Names are stored this way when
 * imported and queries are read this way, so matching needs no database extension beyond trigrams.
 */

/** Letters that don't decompose into a base letter plus an accent. */
const FOLD: Record<string, string> = { ß: "ss", ł: "l", đ: "d", ð: "d", þ: "th", æ: "ae", œ: "oe", ø: "o", ı: "i" };
const FOLDED = new RegExp(`[${Object.keys(FOLD).join("")}]`, "g");

export const MAX_NORMALIZED = 300;

export function normalizeSearch(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .replace(FOLDED, (c) => FOLD[c])
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .slice(0, MAX_NORMALIZED)
    .trimEnd();
}

/** The distinct words of a query, at most `max` (a query is short; the rest adds nothing). */
export function searchTokens(query: string, max = 6): string[] {
  return [...new Set(normalizeSearch(query).split(" ").filter(Boolean))].slice(0, max).map((w) => w.slice(0, 40));
}
