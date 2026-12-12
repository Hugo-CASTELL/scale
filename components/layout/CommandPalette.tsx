"use client";

import { useTranslations } from "next-intl";
import { useId, useMemo, useState, type KeyboardEvent, type RefObject } from "react";
import { useRouter } from "@/i18n/navigation";
import { ACCOUNT_LINKS, matchesSearch, NAV_GROUPS, type NavKey } from "@/lib/nav";

type Entry = { id: string; group: string; title: string; description: string; keywords: string; run: () => void };

/**
 * Page search: a modal opened from the header (or Ctrl/⌘K, "/"). A combobox filtering the pages
 * as one types; arrows move, Enter opens, Escape closes. Account pages only when signed in;
 * a signed-out visitor gets "Sign in" instead.
 */
export function CommandPalette({ ref, signedIn, onSignIn }: { ref: RefObject<HTMLDialogElement | null>; signedIn: boolean; onSignIn: () => void }) {
  const t = useTranslations("Common");
  const router = useRouter();
  const id = useId();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(0);
  const close = () => ref.current?.close();

  const entries = useMemo<Entry[]>(() => {
    const page = (group: string, link: { href: string; key: NavKey }): Entry => ({
      id: link.href,
      group,
      title: t(`nav.${link.key}`),
      description: t(`nav.descriptions.${link.key}`),
      keywords: t(`search.keywords.${link.key}`),
      run: () => router.push(link.href),
    });
    const all = NAV_GROUPS.flatMap((g) => g.items.map((link) => page(t(`nav.${g.id}`), link)));
    if (signedIn) all.push(...ACCOUNT_LINKS.map((link) => page(t("nav.account"), link)));
    else all.push({ id: "sign-in", group: t("nav.account"), title: t("search.signIn"), description: t("search.signInHint"), keywords: "", run: onSignIn });
    return all;
  }, [t, router, signedIn, onSignIn]);

  const results = entries.filter((e) => matchesSearch(query, e.title, `${e.keywords} ${e.description}`));
  const index = Math.min(selected, results.length - 1);
  // Results stay in group order, so each group is one run of the flat list (arrow keys walk the flat list).
  const sections: { group: string; key: number; entries: { entry: Entry; i: number }[] }[] = [];
  results.forEach((entry, i) => {
    const last = sections.at(-1);
    if (last?.group === entry.group) last.entries.push({ entry, i });
    else sections.push({ group: entry.group, key: sections.length, entries: [{ entry, i }] });
  });
  const optionId = (i: number) => `${id}-option-${i}`;

  const choose = (entry: Entry | undefined) => {
    if (!entry) return;
    close();
    entry.run();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (results.length === 0) return;
      const step = e.key === "ArrowDown" ? 1 : -1;
      setSelected((index + step + results.length) % results.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      choose(results[index]);
    }
  };

  return (
    <dialog
      ref={ref}
      aria-label={t("search.open")}
      closedby="any"
      onClose={() => {
        setQuery("");
        setSelected(0);
      }}
      className="palette text-ink backdrop:bg-ink/40 backdrop:backdrop-blur-sm"
    >
      <div className="flex items-center gap-3 border-b border-line px-4">
        <SearchIcon className="size-[18px] flex-none text-ink-2" />
        <input
          type="text"
          role="combobox"
          aria-expanded="true"
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={results.length > 0 ? optionId(index) : undefined}
          aria-label={t("search.open")}
          aria-describedby={`${id}-hint`}
          placeholder={t("search.placeholder")}
          // eslint-disable-next-line jsx-a11y/no-autofocus -- the dialog's whole purpose is this field.
          autoFocus
          autoComplete="off"
          spellCheck={false}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setSelected(0);
          }}
          onKeyDown={onKeyDown}
          className="h-14 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-ink-2"
        />
        <button type="button" onClick={close} className="focus-ring caps flex-none rounded-md border border-line px-1.5 py-0.5 text-ink-2 hover:text-ink">
          Esc
        </button>
      </div>

      <div id={`${id}-list`} role="listbox" aria-label={t("search.results")} className="max-h-[min(24rem,60dvh)] overflow-y-auto overscroll-contain p-2 empty:hidden">
        {sections.map((section) => (
          <div key={section.group} role="group" aria-labelledby={`${id}-${section.key}`}>
            <div id={`${id}-${section.key}`} className="caps px-3 pt-2 pb-1 text-ink-2">
              {section.group}
            </div>
            {section.entries.map(({ entry, i }) => (
              // Options are not focusable: focus stays in the field, which handles the keys (aria-activedescendant).
              // eslint-disable-next-line jsx-a11y/click-events-have-key-events
              <div
                key={entry.id}
                id={optionId(i)}
                role="option"
                tabIndex={-1}
                aria-selected={i === index}
                onPointerMove={() => i !== index && setSelected(i)}
                onClick={() => choose(entry)}
                className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl px-3 py-2.5 aria-selected:bg-field"
              >
                <span className="min-w-0">
                  <span className="block font-medium">{entry.title}</span>
                  <span className="block truncate text-sm text-ink-2">{entry.description}</span>
                </span>
                <span aria-hidden="true" className={`text-ink-2 ${i === index ? "" : "invisible"}`}>
                  ↵
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
      {results.length === 0 && (
        <p role="status" className="px-5 pt-2 pb-6 text-sm text-ink-2">
          {t("search.empty", { query: query.trim() })}
        </p>
      )}
      <p id={`${id}-hint`} className="hidden border-t border-line px-5 py-2.5 text-xs text-ink-2 sm:block">
        {t("search.hint")}
      </p>
    </dialog>
  );
}

export function SearchIcon({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className={className} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
      <circle cx="9" cy="9" r="5.75" />
      <path d="M13.25 13.25 17 17" />
    </svg>
  );
}
