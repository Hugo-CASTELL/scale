/**
 * The site's pages, grouped as the header shows them. One list for the mobile menu, the desktop
 * dropdowns and the page search; `key` names the page's messages under `Common.nav`.
 */
export const NAV_GROUPS = [
  {
    id: "quizzes",
    items: [
      { href: "/quiz/calories", key: "calorieQuiz" },
      { href: "/quiz/macros", key: "macroQuiz" },
    ],
  },
  {
    id: "toolbox",
    items: [
      { href: "/tdee", key: "calculator" },
      { href: "/macros", key: "macros" },
    ],
  },
] as const;

/** Pages behind the session: shown (and searchable) only when signed in. */
export const ACCOUNT_LINKS = [
  { href: "/log", key: "quickLog" },
  { href: "/dashboard", key: "dashboard" },
] as const;

export type NavGroupId = (typeof NAV_GROUPS)[number]["id"];
export type NavKey = (typeof NAV_GROUPS)[number]["items"][number]["key"] | (typeof ACCOUNT_LINKS)[number]["key"];

/** Lower case, accents dropped, so "calo" finds "Calorías" and "zl" finds "Żł…". */
export function normalizeSearch(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/ł/g, "l")
    .replace(/Ł/g, "L")
    .toLowerCase()
    .trim();
}

/** Whether every word of the query appears in the title or the keywords. An empty query matches all. */
export function matchesSearch(query: string, title: string, keywords = ""): boolean {
  const words = normalizeSearch(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const haystack = normalizeSearch(`${title} ${keywords}`);
  return words.every((w) => haystack.includes(w));
}

/** Whether `pathname` (locale-free) is `href` or one of its sub-pages. */
export function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
