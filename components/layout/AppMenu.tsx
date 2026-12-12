"use client";

import { useTranslations } from "next-intl";
import { useId, useRef } from "react";
import { Link, usePathname } from "@/i18n/navigation";
import { signOut } from "@/lib/auth/actions";
import { ACCOUNT_LINKS, isActive, NAV_GROUPS } from "@/lib/nav";
import type { UnitSystem } from "@/lib/tdee/units";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { UnitSetting } from "./UnitSetting";

export type MenuUser = { name: string | null; email: string; unit: UnitSystem | null };

const navLink =
  "focus-ring flex min-h-12 items-center justify-between rounded-2xl px-4 font-medium transition-colors hover:bg-field aria-[current=page]:bg-field";

/**
 * The header's menu button and its sheet. Below `lg` it is the whole menu (pages grouped as
 * quizzes and toolbox, settings, account), a bottom sheet on phones in reach of the thumb.
 * From `lg` up the pages are in the header bar, so the same sheet holds only settings and account.
 */
export function AppMenu({ user, onSignIn }: { user: MenuUser | null; onSignIn: () => void }) {
  const t = useTranslations("Common");
  const ta = useTranslations("Auth");
  const pathname = usePathname();
  const menuRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const close = () => menuRef.current?.close();
  const label = user ? (user.name ?? user.email) : null;
  const current = (href: string) => (isActive(pathname, href) ? "page" : undefined);

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => menuRef.current?.showModal()}
        className={`focus-ring -mr-1 flex h-10 min-w-10 flex-none items-center justify-center gap-2 rounded-full border border-line p-1 transition-colors hover:border-ink ${user ? "sm:pr-3 lg:pr-1 xl:pr-3" : ""}`}
      >
        {label ? (
          <>
            <Avatar label={label} />
            <span className="hidden max-w-[10rem] truncate text-sm font-medium sm:block lg:hidden xl:block">{label}</span>
            <span className="sr-only">· {ta("account")}</span>
          </>
        ) : (
          <>
            <span aria-hidden="true" className="flex w-4 flex-col gap-[5px] lg:hidden">
              <span className="h-[1.5px] rounded-full bg-ink" />
              <span className="h-[1.5px] rounded-full bg-ink" />
            </span>
            <span className="sr-only lg:hidden">{t("openMenu")}</span>
            <GlobeIcon className="hidden size-[18px] lg:block" />
            <span className="sr-only max-lg:hidden">{t("nav.settings")}</span>
          </>
        )}
      </button>

      <dialog ref={menuRef} aria-labelledby={titleId} closedby="any" className="sheet text-ink backdrop:bg-ink/40 backdrop:backdrop-blur-sm">
        <div className="flex flex-col gap-5 p-5 sm:p-6">
          <div aria-hidden="true" className="mx-auto -mt-2 -mb-2 h-1 w-10 rounded-full bg-line sm:hidden" />

          <div className="flex items-start justify-between gap-4">
            {user && label ? (
              <div className="flex min-w-0 items-center gap-3">
                <Avatar label={label} large />
                <p className="min-w-0 text-sm">
                  <span id={titleId} className="block truncate font-display text-lg font-semibold tracking-[-0.02em]">
                    {label}
                  </span>
                  <span className="block truncate text-ink-2">
                    <span className="sr-only">{ta("signedInAs")} </span>
                    {user.email}
                  </span>
                </p>
              </div>
            ) : (
              <h2 id={titleId} className="font-display text-2xl font-semibold tracking-[-0.03em]">
                <span className="lg:hidden">{t("menuTitle")}</span>
                <span className="max-lg:hidden">{t("nav.settings")}</span>
                <span className="text-accent">.</span>
              </h2>
            )}
            <button type="button" onClick={close} className="focus-ring -mt-1 -mr-2 grid size-10 flex-none place-items-center rounded-full text-ink-2 hover:text-ink">
              <span aria-hidden="true" className="text-xl leading-none">
                ×
              </span>
              <span className="sr-only">{t("closeMenu")}</span>
            </button>
          </div>

          {/* In the header bar from lg up. */}
          {user && (
            <div className="grid grid-cols-2 gap-2 lg:hidden">
              {ACCOUNT_LINKS.map((link, i) => (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={current(link.href)}
                  onClick={close}
                  className={`focus-ring inline-flex min-h-11 items-center justify-center rounded-full px-4 text-sm font-medium transition-colors ${
                    i === 0 ? "bg-ink text-paper" : "border border-line hover:border-ink aria-[current=page]:border-ink"
                  }`}
                >
                  {t(`nav.${link.key}`)}
                </Link>
              ))}
            </div>
          )}

          <nav aria-label={t("nav.label")} className="-mx-1 flex flex-col gap-4 lg:hidden">
            {NAV_GROUPS.map((group) => (
              <section key={group.id} aria-labelledby={`${titleId}-${group.id}`}>
                <h3 id={`${titleId}-${group.id}`} className="caps px-4 pb-1.5 text-ink-2">
                  {t(`nav.${group.id}`)}
                </h3>
                <ul className="flex flex-col gap-1">
                  {group.items.map((link) => (
                    <li key={link.href}>
                      <Link href={link.href} aria-current={current(link.href)} onClick={close} className={navLink}>
                        {t(`nav.${link.key}`)}
                        <span aria-hidden="true" className="text-ink-2">
                          →
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </nav>

          <div className="flex flex-col gap-3 border-t border-line pt-4 lg:border-t-0 lg:pt-0">
            <UnitSetting account={user && { unit: user.unit }} />
            <LanguageSwitcher onNavigate={close} />
          </div>

          {user ? (
            <form action={signOut}>
              <button
                type="submit"
                className="focus-ring inline-flex min-h-11 w-full items-center justify-center rounded-full border border-line font-medium transition-colors hover:border-ink"
              >
                {ta("signOut")}
              </button>
            </form>
          ) : (
            // In the header bar from lg up.
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => {
                close();
                onSignIn();
              }}
              className="focus-ring inline-flex min-h-11 w-full items-center justify-center rounded-full bg-ink px-6 font-medium text-paper lg:hidden"
            >
              {ta("signIn")}
            </button>
          )}
        </div>
      </dialog>
    </>
  );
}

export function Avatar({ label, large = false }: { label: string; large?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`grid flex-none place-items-center rounded-full bg-accent font-semibold text-paper uppercase ${large ? "size-10 text-base" : "size-8 text-xs"}`}
    >
      {label.charAt(0)}
    </span>
  );
}

function GlobeIcon({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className={className} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
      <circle cx="10" cy="10" r="7.25" />
      <path d="M2.75 10h14.5M10 2.75c2 2 3 4.4 3 7.25s-1 5.25-3 7.25c-2-2-3-4.4-3-7.25s1-5.25 3-7.25Z" />
    </svg>
  );
}
