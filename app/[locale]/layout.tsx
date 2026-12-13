import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Geist_Mono, Host_Grotesk } from "next/font/google";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { HeaderAuth, HeaderAuthFallback } from "@/components/auth/HeaderAuth";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { ServiceWorkerRegistration } from "@/components/pwa/ServiceWorkerRegistration";
import { routing } from "@/i18n/routing";
import { APP_NAME, PAPER_DARK, PAPER_LIGHT } from "@/lib/pwa/brand";
import "../globals.css";

/* latin-ext: the accented letters of Polish, Czech, etc. Only downloaded when a page uses them. */
const body = Host_Grotesk({
  variable: "--font-body",
  subsets: ["latin", "latin-ext"],
});

const heading = Bricolage_Grotesque({
  variable: "--font-heading",
  subsets: ["latin", "latin-ext"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin", "latin-ext"],
});

/** Edge to edge on notched phones (the header pads by the safe area), browser chrome tinted like the paper. */
export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: PAPER_LIGHT },
    { media: "(prefers-color-scheme: dark)", color: PAPER_DARK },
  ],
};

/**
 * Installed app (see app/manifest.ts). The iOS status bar stays opaque ("default"): translucent
 * would draw white status text over the light paper.
 */
export const metadata: Metadata = {
  applicationName: APP_NAME,
  appleWebApp: { title: APP_NAME, statusBarStyle: "default" },
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "Common" });

  return (
    <html lang={locale} className={`${body.variable} ${heading.variable} ${geistMono.variable} h-full`}>
      <body className="flex min-h-full flex-col">
        <ServiceWorkerRegistration />
        <NextIntlClientProvider>
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-paper"
          >
            {t("skipToContent")}
          </a>
          <SiteHeader>
            <Suspense fallback={<HeaderAuthFallback />}>
              <HeaderAuth />
            </Suspense>
          </SiteHeader>
          <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-5 pb-16 sm:px-8">
            {children}
          </main>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
