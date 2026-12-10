"use client";

import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import { Link, usePathname } from "@/i18n/navigation";
import { signOut } from "@/lib/auth/actions";

export function UserMenu({ name, email }: { name: string | null; email: string }) {
  const t = useTranslations("Auth");
  const menuId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const label = name ?? email;
  const onDashboard = usePathname() === "/dashboard";

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((value) => !value)}
        className="focus-ring flex h-9 items-center gap-2 rounded-full border border-line py-1 pr-3 pl-1 text-sm font-medium hover:border-ink"
      >
        <span aria-hidden="true" className="grid size-7 place-items-center rounded-full bg-accent text-xs font-semibold text-paper uppercase">
          {label.charAt(0)}
        </span>
        <span className="max-w-[10rem] truncate">{label}</span>
        <span className="sr-only">· {t("account")}</span>
      </button>
      {open && (
        <div
          id={menuId}
          className="absolute top-full right-0 z-50 mt-2 flex w-64 flex-col gap-3 rounded-2xl border border-line bg-paper p-4 shadow-lg"
        >
          <p className="text-sm">
            <span className="caps block text-ink-2">{t("signedInAs")}</span>
            <span className="block truncate">{email}</span>
          </p>
          <Link
            href="/dashboard"
            aria-current={onDashboard ? "page" : undefined}
            onClick={() => setOpen(false)}
            className="focus-ring inline-flex min-h-10 w-full items-center justify-between rounded-full bg-ink px-4 font-medium text-paper"
          >
            {t("dashboard")}
            <span aria-hidden="true">→</span>
          </Link>
          <form action={signOut}>
            <button
              type="submit"
              className="focus-ring inline-flex min-h-10 w-full items-center justify-center rounded-full border border-line font-medium hover:border-ink"
            >
              {t("signOut")}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
