"use client";

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { SignInModal } from "@/components/auth/SignInDialog";
import { Link, usePathname } from "@/i18n/navigation";
import { ACCOUNT_LINKS, isActive, NAV_GROUPS } from "@/lib/nav";
import { AppMenu, type MenuUser } from "./AppMenu";
import { CommandPalette, SearchIcon } from "./CommandPalette";
import { NavDropdown } from "./NavDropdown";

const noop = () => () => {};
const isApple = () => /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

/** Typing in a field: "/" there is text, not a shortcut. */
function isEditable(target: EventTarget | null) {
  return target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
}

/**
 * Everything right of the logo. Below `lg`: search and the menu button (the menu holds the
 * pages). From `lg` up: the pages grouped in two dropdowns, page search, then quick links to
 * Quick log and the dashboard (signed in) or settings and Sign in (signed out).
 */
export function SiteNav({ user, providers }: { user: MenuUser | null; providers: { google: boolean; apple: boolean } }) {
  const t = useTranslations("Common");
  const ta = useTranslations("Auth");
  const pathname = usePathname();
  const paletteRef = useRef<HTMLDialogElement>(null);
  // Outside the menu's <dialog>: a modal inside a closed dialog could not show.
  const signInRef = useRef<HTMLDialogElement>(null);
  const apple = useSyncExternalStore(noop, isApple, () => false);
  const openSearch = () => paletteRef.current?.showModal();
  const openSignIn = useCallback(() => signInRef.current?.showModal(), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const combo = e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey;
      const slash = e.key === "/" && !e.metaKey && !e.ctrlKey && !e.altKey && !isEditable(e.target);
      if (!combo && !slash) return;
      const palette = paletteRef.current;
      if (!palette || (document.querySelector("dialog[open]") && !palette.open)) return; // Another modal is up.
      e.preventDefault();
      if (!palette.open) palette.showModal();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const groups = NAV_GROUPS.map((group) => ({
    id: group.id,
    label: t(`nav.${group.id}`),
    items: group.items.map((item) => ({ href: item.href, title: t(`nav.${item.key}`), description: t(`nav.descriptions.${item.key}`) })),
  }));
  const [quickLog, dashboard] = ACCOUNT_LINKS;

  return (
    <div className="flex flex-1 items-center justify-end gap-2 lg:justify-between lg:gap-4">
      <nav aria-label={t("nav.label")} className="hidden items-center gap-1 lg:flex">
        {groups.map((group) => (
          <NavDropdown key={group.id} label={group.label} items={group.items} />
        ))}
      </nav>

      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={openSearch}
          aria-keyshortcuts={apple ? "Meta+K" : "Control+K"}
          className="focus-ring flex size-10 items-center justify-center gap-2 rounded-full text-ink-2 transition-colors hover:text-ink lg:mr-2 lg:h-9 lg:w-48 lg:justify-start lg:border lg:border-line lg:pr-1.5 lg:pl-3 lg:hover:border-ink xl:w-60"
        >
          <SearchIcon className="size-[18px] flex-none" />
          <span className="sr-only lg:not-sr-only lg:flex-1 lg:text-left lg:text-sm">{t("search.placeholder")}</span>
          <kbd aria-hidden="true" className="hidden rounded-md border border-line px-1.5 py-0.5 font-sans text-xs lg:block">
            {apple ? "⌘K" : "Ctrl K"}
          </kbd>
        </button>

        {user ? (
          <div className="hidden items-center gap-2 lg:flex">
            <Link href={quickLog.href} aria-current={isActive(pathname, quickLog.href) ? "page" : undefined} className="focus-ring inline-flex h-9 items-center gap-1.5 rounded-full bg-ink px-4 text-sm font-medium text-paper">
              <span aria-hidden="true" className="text-base leading-none">
                +
              </span>
              {t(`nav.${quickLog.key}`)}
            </Link>
            <Link
              href={dashboard.href}
              aria-current={isActive(pathname, dashboard.href) ? "page" : undefined}
              className="focus-ring inline-flex h-9 items-center rounded-full px-3 text-sm font-medium text-ink-2 transition-colors hover:bg-field hover:text-ink aria-[current=page]:text-ink"
            >
              {t(`nav.${dashboard.key}`)}
            </Link>
          </div>
        ) : (
          <button type="button" aria-haspopup="dialog" onClick={openSignIn} className="focus-ring hidden h-9 items-center rounded-full bg-ink px-4 text-sm font-medium text-paper lg:inline-flex">
            {ta("signIn")}
          </button>
        )}

        <AppMenu user={user} onSignIn={openSignIn} />
      </div>

      <CommandPalette ref={paletteRef} signedIn={!!user} onSignIn={openSignIn} />
      {!user && <SignInModal ref={signInRef} providers={providers} handleOAuthErrors />}
    </div>
  );
}
