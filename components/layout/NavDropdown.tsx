"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Link, usePathname } from "@/i18n/navigation";
import { isActive } from "@/lib/nav";

export type DropdownItem = { href: string; title: string; description: string };

/**
 * A group of the desktop header ("Quizzes", "Toolbox"): a disclosure button opening a panel of
 * links (the disclosure navigation pattern, not an ARIA menu, so links behave as links).
 * Closes on Escape, a click or focus elsewhere, and navigation.
 */
export function NavDropdown({ label, items }: { label: string; items: readonly DropdownItem[] }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [openedAt, setOpenedAt] = useState(pathname);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const active = items.some((item) => isActive(pathname, item.href));

  // Navigating closes the panel (state adjusted while rendering, not in an effect).
  if (open && openedAt !== pathname) {
    setOpen(false);
    setOpenedAt(pathname);
  }

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    const root = rootRef.current;
    // Tabbing away closes; a click (relatedTarget null) is the pointer listener's call.
    const onFocusOut = (e: FocusEvent) => {
      const next = e.relatedTarget as Node | null;
      if (next && !root?.contains(next)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    root?.addEventListener("focusout", onFocusOut);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
      root?.removeEventListener("focusout", onFocusOut);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => {
          setOpenedAt(pathname);
          setOpen((o) => !o);
        }}
        data-active={active || undefined}
        className="focus-ring flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-ink-2 transition-colors hover:bg-field hover:text-ink aria-expanded:bg-field aria-expanded:text-ink data-active:text-ink"
      >
        {active && <span aria-hidden="true" className="size-1.5 rounded-full bg-accent" />}
        {label}
        <svg aria-hidden="true" viewBox="0 0 16 16" className={`size-3.5 transition-transform ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 6l4 4 4-4" />
        </svg>
      </button>
      <div
        id={panelId}
        hidden={!open}
        className="absolute top-[calc(100%+0.5rem)] left-0 z-40 w-80 rounded-[20px] border border-line bg-paper p-2 shadow-[0_1px_2px_rgb(0_0_0/0.06),0_16px_40px_-12px_var(--panel-shadow)]"
      >
        <ul className="grid gap-1">
          {items.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={isActive(pathname, item.href) ? "page" : undefined}
                onClick={() => setOpen(false)}
                className="focus-ring block rounded-2xl px-4 py-3 transition-colors hover:bg-field aria-[current=page]:bg-field"
              >
                <span className="block font-medium">{item.title}</span>
                <span className="mt-0.5 block text-sm text-ink-2">{item.description}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
