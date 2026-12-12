"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { LOCALE_NAMES, routing } from "@/i18n/routing";

/**
 * A settings row of the menu: the current language by name, opening onto every language, each
 * named in itself. A list rather than pills, so it holds any number of languages.
 * Links, not a form: switching language is a navigation to the same page in that language.
 */
export function LanguageSwitcher({ onNavigate }: { onNavigate?: () => void }) {
  const t = useTranslations("Common");
  const current = useLocale();
  const pathname = usePathname();
  return (
    <details className="group">
      <summary className="focus-ring -mx-1 flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-1 [&::-webkit-details-marker]:hidden">
        <span className="caps text-ink-2">{t("language")}</span>
        <span className="flex items-center gap-2 text-sm font-medium">
          {LOCALE_NAMES[current]}
          <svg aria-hidden="true" viewBox="0 0 16 16" className="size-4 text-ink-2 transition-transform group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 6l4 4 4-4" />
          </svg>
        </span>
      </summary>
      <nav aria-label={t("language")} className="mt-1">
        <ul className="grid gap-1">
          {routing.locales.map((locale) => (
            <li key={locale}>
              <Link
                href={pathname}
                locale={locale}
                lang={locale}
                hrefLang={locale}
                aria-current={locale === current ? "true" : undefined}
                onClick={onNavigate}
                className="focus-ring flex min-h-11 items-center gap-3 rounded-xl px-3 transition-colors hover:bg-field aria-[current=true]:bg-field aria-[current=true]:font-medium"
              >
                <span className="flex-1">{LOCALE_NAMES[locale]}</span>
                <span aria-hidden="true" className="caps text-ink-2">
                  {locale}
                </span>
                <svg aria-hidden="true" viewBox="0 0 16 16" className={`size-4 ${locale === current ? "text-accent" : "invisible"}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3.5 8.5l3 3 6-7" />
                </svg>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </details>
  );
}
