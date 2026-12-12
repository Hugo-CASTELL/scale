"use client";

import { useLocale, useTranslations } from "next-intl";
import { useId } from "react";
import { Link, usePathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";

/** A settings row of the menu: same pills as the units, but links (switching language navigates). */
export function LanguageSwitcher({ onNavigate }: { onNavigate?: () => void }) {
  const t = useTranslations("Common");
  const labelId = useId();
  const current = useLocale();
  const pathname = usePathname();
  return (
    <nav aria-labelledby={labelId} className="flex items-center justify-between gap-3">
      <span id={labelId} className="caps text-ink-2">
        {t("language")}
      </span>
      <ul className="flex gap-1.5">
        {routing.locales.map((locale) => (
          <li key={locale}>
            <Link
              href={pathname}
              locale={locale}
              lang={locale}
              hrefLang={locale}
              aria-current={locale === current ? "true" : undefined}
              title={t(`languages.${locale}`)}
              onClick={onNavigate}
              className="chip min-h-9 px-3.5 py-1 text-sm uppercase aria-[current=true]:border-ink aria-[current=true]:bg-ink aria-[current=true]:text-paper"
            >
              {locale}
              <span className="sr-only"> · {t(`languages.${locale}`)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
