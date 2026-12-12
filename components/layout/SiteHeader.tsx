"use client";

import { useTranslations } from "next-intl";
import { useSyncExternalStore, type ReactNode } from "react";
import { Link, usePathname } from "@/i18n/navigation";

function subscribeScroll(listener: () => void) {
  window.addEventListener("scroll", listener, { passive: true });
  return () => window.removeEventListener("scroll", listener);
}
const isScrolled = () => window.scrollY > 4;

/**
 * Slim sticky bar over the paper ground: a hairline shows only once the page scrolls under it.
 * `children` is the menu; the quizzes get a bare exit instead, so the quiz reads as one flow.
 */
export function SiteHeader({ children }: { children: ReactNode }) {
  const t = useTranslations("Common");
  const inQuiz = usePathname().startsWith("/quiz/");
  const scrolled = useSyncExternalStore(subscribeScroll, isScrolled, () => false);

  return (
    <header
      data-scrolled={scrolled || undefined}
      className="sticky top-0 z-30 bg-paper/80 pt-[env(safe-area-inset-top)] backdrop-blur-md transition-shadow duration-200 data-scrolled:shadow-[0_1px_0_var(--line)]"
    >
      <div className="mx-auto flex h-14 w-full max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
        <Link href="/" className="focus-ring rounded font-display text-xl font-bold tracking-[-0.04em]">
          scale<span className="text-accent">.</span>
        </Link>
        {inQuiz ? (
          <Link href="/" className="focus-ring -mr-2 grid size-10 place-items-center rounded-full text-ink-2 transition-colors hover:text-ink">
            <span aria-hidden="true" className="text-2xl leading-none">
              ×
            </span>
            <span className="sr-only">{t("leaveQuiz")}</span>
          </Link>
        ) : (
          children
        )}
      </div>
    </header>
  );
}
