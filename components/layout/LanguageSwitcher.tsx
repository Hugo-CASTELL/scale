"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";

export function LanguageSwitcher() {
  const t = useTranslations("Common");
  const current = useLocale();
  const pathname = usePathname();
  return (
    <nav aria-label={t("languageNav")}>
      <ul className="flex gap-1 rounded-full border border-line p-1 text-xs font-medium tracking-[0.08em] uppercase">
        {routing.locales.map((locale) => (
          <li key={locale}>
            <Link
              href={pathname}
              locale={locale}
              lang={locale}
              hrefLang={locale}
              aria-current={locale === current ? "true" : undefined}
              title={t(`languages.${locale}`)}
              className="focus-ring block rounded-full px-3 py-1.5 text-ink-2 transition-colors hover:text-ink aria-[current=true]:bg-ink aria-[current=true]:text-paper"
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
