"use client";

import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

const OPEN_DELAY = 250;
const CLOSE_DELAY = 250;
const GAP = 8;
const EDGE = 8;

/**
 * Toggletip: opens on click/tap/Enter (stays open), or on mouse hover (closes when the pointer
 * leaves both the button and the bubble). Escape and clicking outside close it (native popover).
 * Meets WCAG 1.4.13: the content is hoverable, dismissible and persistent.
 *
 * The bubble is positioned from the button's rect before its first paint, whichever way it was
 * opened, so it never flashes at the viewport corner.
 */
export function InfoTip({ field, children, tone = "paper" }: { field: string; children: ReactNode; tone?: "paper" | "panel" }) {
  const t = useTranslations("Tdee.info");
  const popoverId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const pinned = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const el = ref.current;
    const button = buttonRef.current;
    if (!el || !button) return;

    const place = () => {
      const b = button.getBoundingClientRect();
      const vw = document.documentElement.clientWidth;
      const vh = window.innerHeight;
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      // Prefer below, left-aligned with the button; flip above / shift left when it doesn't fit.
      let top = b.bottom + GAP;
      if (top + h > vh - EDGE && b.top - GAP - h >= EDGE) top = b.top - GAP - h;
      const left = Math.min(Math.max(EDGE, b.left - 12), vw - w - EDGE);
      el.style.top = `${Math.round(top)}px`;
      el.style.left = `${Math.round(left)}px`;
    };

    // beforetoggle fires synchronously inside showPopover(); measuring in the following
    // animation frame still happens before the first paint of the open bubble.
    let frame = 0;
    const onBeforeToggle = (e: Event) => {
      if ((e as ToggleEvent).newState !== "open") return;
      el.style.visibility = "hidden";
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        place();
        el.style.visibility = "";
      });
    };
    const onToggle = (e: Event) => {
      const isOpen = (e as ToggleEvent).newState === "open";
      setOpen(isOpen);
      if (!isOpen) pinned.current = false;
    };
    const onViewportChange = () => {
      if (el.matches(":popover-open")) place();
    };

    el.addEventListener("beforetoggle", onBeforeToggle);
    el.addEventListener("toggle", onToggle);
    window.addEventListener("scroll", onViewportChange, { capture: true, passive: true });
    window.addEventListener("resize", onViewportChange);
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("beforetoggle", onBeforeToggle);
      el.removeEventListener("toggle", onToggle);
      window.removeEventListener("scroll", onViewportChange, { capture: true });
      window.removeEventListener("resize", onViewportChange);
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  const clearTimer = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };

  const hoverIn = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    clearTimer();
    if (!ref.current?.matches(":popover-open")) {
      timer.current = setTimeout(() => ref.current?.showPopover(), OPEN_DELAY);
    }
  };

  const hoverOut = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    clearTimer();
    if (!pinned.current) {
      timer.current = setTimeout(() => {
        if (ref.current?.matches(":popover-open")) ref.current.hidePopover();
      }, CLOSE_DELAY);
    }
  };

  const toneClass =
    tone === "panel"
      ? "border-panel-ink-2/60 text-panel-ink-2 hover:border-panel-ink hover:text-panel-ink focus-visible:outline-panel-ink aria-expanded:bg-panel-ink aria-expanded:text-panel"
      : "border-ink-2/50 text-ink-2 hover:border-ink hover:text-ink focus-visible:outline-ink aria-expanded:bg-ink aria-expanded:text-paper aria-expanded:border-ink";

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        popoverTarget={popoverId}
        aria-expanded={open}
        aria-label={t("open", { field })}
        onClick={(e) => {
          clearTimer();
          if (open && !pinned.current) {
            // Opened by hover: a click pins it instead of closing it.
            e.preventDefault();
            pinned.current = true;
            return;
          }
          pinned.current = !open;
        }}
        onPointerEnter={hoverIn}
        onPointerLeave={hoverOut}
        className={`relative inline-flex size-5 shrink-0 items-center justify-center rounded-full border font-display text-[0.6875rem] font-semibold italic transition-colors before:absolute before:-inset-2.5 before:content-[''] focus-visible:outline-2 focus-visible:outline-offset-2 ${toneClass}`}
      >
        <span aria-hidden="true">i</span>
      </button>
      <div ref={ref} id={popoverId} popover="auto" onPointerEnter={hoverIn} onPointerLeave={hoverOut} className="infotip">
        {children}
      </div>
    </>
  );
}
