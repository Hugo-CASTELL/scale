import { defineRouting } from "next-intl/routing";

/**
 * Supported languages. To add one (say Polish, "pl"):
 * 1. add its code here and its name in that language to LOCALE_NAMES below;
 * 2. copy messages/en.json to messages/pl.json and translate the values (keep keys and
 *    {placeholders}; give plurals every form the language needs, e.g. one/few/many/other);
 * 3. run `npm test`: i18n/messages.test.ts checks the new file against the English one.
 */
export const LOCALES = ["en", "fr", "pl"] as const;
export type Locale = (typeof LOCALES)[number];

/** Each language named in itself, as the language switcher shows it whatever the page language. */
export const LOCALE_NAMES: Record<Locale, string> = {
  en: "English",
  fr: "Français",
  pl: "Polski",
};

export const routing = defineRouting({
  locales: LOCALES,
  defaultLocale: "en",
});
