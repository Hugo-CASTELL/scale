"use client";

import { useTranslations } from "next-intl";
import { useId, useOptimistic, useRef, useTransition } from "react";
import { SignInModal } from "@/components/auth/SignInDialog";
import { Link, usePathname } from "@/i18n/navigation";
import { signOut } from "@/lib/auth/actions";
import { UNIT_SYSTEMS, type UnitSystem } from "@/lib/tdee/units";
import { setUnitAction } from "@/lib/users/actions";
import { LanguageSwitcher } from "./LanguageSwitcher";

export type MenuUser = { name: string | null; email: string; unit: UnitSystem | null };

const navLink =
  "focus-ring flex min-h-12 items-center justify-between rounded-2xl px-4 font-medium transition-colors hover:bg-field aria-[current=page]:bg-field";

/**
 * The header's single button and its menu: navigation, settings and the account.
 * A bottom sheet on phones (in reach of the thumb), a panel under the header from `sm` up.
 */
export function AppMenu({ user, providers }: { user: MenuUser | null; providers: { google: boolean; apple: boolean } }) {
  const t = useTranslations("Common");
  const ta = useTranslations("Auth");
  const pathname = usePathname();
  const menuRef = useRef<HTMLDialogElement>(null);
  // Outside the menu's <dialog>: a modal inside a closed dialog could not show.
  const signInRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const close = () => menuRef.current?.close();
  const label = user ? (user.name ?? user.email) : null;

  const links = [
    { href: "/tdee", text: t("nav.calculator") },
    { href: "/macros", text: t("nav.macros") },
    user ? { href: "/dashboard", text: t("nav.dashboard") } : { href: "/quiz/calories", text: t("nav.calorieQuiz") },
    { href: "/quiz/macros", text: t("nav.macroQuiz") },
  ] as const;

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => menuRef.current?.showModal()}
        className={`focus-ring -mr-1 flex h-10 min-w-10 items-center justify-center gap-2 rounded-full border border-line p-1 transition-colors hover:border-ink ${user ? "sm:pr-3" : ""}`}
      >
        {label ? (
          <>
            <Avatar label={label} />
            <span className="hidden max-w-[10rem] truncate text-sm font-medium sm:block">{label}</span>
            <span className="sr-only">· {ta("account")}</span>
          </>
        ) : (
          <>
            <span aria-hidden="true" className="flex w-4 flex-col gap-[5px]">
              <span className="h-[1.5px] rounded-full bg-ink" />
              <span className="h-[1.5px] rounded-full bg-ink" />
            </span>
            <span className="sr-only">{t("openMenu")}</span>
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
                {t("menuTitle")}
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

          <nav aria-label={t("nav.label")} className="-mx-1">
            <ul className="flex flex-col gap-1">
              {links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} aria-current={pathname === link.href ? "page" : undefined} onClick={close} className={navLink}>
                    {link.text}
                    <span aria-hidden="true" className="text-ink-2">
                      →
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="flex flex-col gap-3 border-t border-line pt-4">
            {user && <UnitSetting unit={user.unit} />}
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
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => {
                close();
                signInRef.current?.showModal();
              }}
              className="focus-ring inline-flex min-h-11 w-full items-center justify-center rounded-full bg-ink px-6 font-medium text-paper"
            >
              {ta("signIn")}
            </button>
          )}
        </div>
      </dialog>

      {!user && <SignInModal ref={signInRef} providers={providers} handleOAuthErrors />}
    </>
  );
}

function Avatar({ label, large = false }: { label: string; large?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`grid flex-none place-items-center rounded-full bg-accent font-semibold text-paper uppercase ${large ? "size-10 text-base" : "size-8 text-xs"}`}
    >
      {label.charAt(0)}
    </span>
  );
}

/** The kg/lb preference: a setting of the account, rarely changed, so it lives here rather than in the forms. */
function UnitSetting({ unit }: { unit: UnitSystem | null }) {
  const t = useTranslations("Auth.units");
  const name = useId();
  const [optimistic, setOptimistic] = useOptimistic(unit);
  const [, startTransition] = useTransition();
  const choose = (next: UnitSystem) =>
    startTransition(async () => {
      setOptimistic(next);
      await setUnitAction(next);
    });
  return (
    <div role="radiogroup" aria-labelledby={`${name}-label`} className="flex items-center justify-between gap-3">
      <span id={`${name}-label`} className="caps text-ink-2">
        {t("legend")}
      </span>
      <span className="flex gap-1.5">
        {UNIT_SYSTEMS.map((u) => (
          <label key={u} className="chip min-h-9 px-3.5 py-1 text-sm">
            <input type="radio" name={name} value={u} checked={optimistic === u} onChange={() => choose(u)} className="sr-only" />
            {t(u)}
          </label>
        ))}
      </span>
    </div>
  );
}
