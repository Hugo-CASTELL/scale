import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { BalanceArt, PlateArt, TrendArt } from "@/components/art/illustrations";
import { HomeCtas } from "@/components/home/HomeCtas";
import { HomeSection } from "@/components/home/HomeSection";
import { PlanPreview } from "@/components/home/PlanPreview";
import { routing, type Locale } from "@/i18n/routing";

export async function generateMetadata({ params }: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: "Metadata" });
  return {
    title: t("homeTitle"),
    description: t("homeDescription"),
    alternates: {
      languages: Object.fromEntries(routing.locales.map((l) => [l, `/${l}`])),
    },
  };
}

const iconProps = { "aria-hidden": true, viewBox: "0 0 20 20", className: "size-5", fill: "none", stroke: "currentColor", strokeWidth: 1.75, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** Small line icons for the approach items: open formula, a target to refine, care. */
const APPROACH = [
  {
    key: "formulas",
    icon: (
      <svg {...iconProps}>
        <path d="M7 4C4.5 4 5 9.5 3 10c2 .5 1.5 6 4 6M13 4c2.5 0 2 5.5 4 6-2 .5-1.5 6-4 6" />
      </svg>
    ),
  },
  {
    key: "estimate",
    icon: (
      <svg {...iconProps}>
        <circle cx="10" cy="10" r="7" />
        <circle cx="10" cy="10" r="3" />
        <path d="M10 1.5v3M10 15.5v3M1.5 10h3M15.5 10h3" />
      </svg>
    ),
  },
  {
    key: "medical",
    icon: (
      <svg {...iconProps}>
        <path d="M10 17s-6.5-3.8-6.5-8.6A3.6 3.6 0 0 1 10 6.2a3.6 3.6 0 0 1 6.5 2.2C16.5 13.2 10 17 10 17Z" />
      </svg>
    ),
  },
] as const;

const STEPS = [
  { key: "answer", Art: BalanceArt },
  { key: "plan", Art: PlateArt },
  { key: "adjust", Art: TrendArt },
] as const;

/**
 * The front door, phone first: the promise and the two ways in, then why to trust the numbers,
 * what you get, how it goes, and the two ways in again. Static: the same page for everyone.
 */
export default async function Home({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const t = await getTranslations("Home");

  return (
    <div className="pb-8">
      <header className="grid items-center gap-10 pt-10 sm:pt-16 lg:grid-cols-[1.15fr_0.85fr] lg:gap-16">
        <div>
          <p className="caps text-ink-2">{t("hero.eyebrow")}</p>
          <h1 className="mt-4 max-w-3xl font-display text-[clamp(2.75rem,8vw,5.5rem)] leading-[0.95] font-semibold tracking-[-0.045em] text-balance">
            {t("hero.title")}
            <span className="text-accent">.</span>
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-ink-2 sm:text-xl">{t("hero.intro")}</p>
          <div className="mt-8">
            <HomeCtas />
          </div>
          <p className="mt-4 text-sm text-ink-2">{t("hero.reassurance")}</p>
        </div>
        <PlanPreview />
      </header>

      <HomeSection id="approach" eyebrow={t("approach.eyebrow")} title={t("approach.title")} intro={t("approach.intro")}>
        <ul className="grid gap-6 md:grid-cols-3 md:gap-8">
          {APPROACH.map((item) => (
            <li key={item.key} className="flex gap-4 md:flex-col">
              <span className="grid size-10 flex-none place-items-center rounded-full bg-accent-soft text-accent">{item.icon}</span>
              <div>
                <h3 className="font-display text-xl font-semibold tracking-[-0.02em]">{t(`approach.items.${item.key}.title`)}</h3>
                <p className="mt-1.5 leading-relaxed text-ink-2">{t(`approach.items.${item.key}.body`)}</p>
              </div>
            </li>
          ))}
        </ul>
      </HomeSection>

      <HomeSection id="steps" eyebrow={t("steps.eyebrow")} title={t("steps.title")}>
        <ol className="grid gap-8 md:grid-cols-3 md:gap-6">
          {STEPS.map(({ key, Art }, i) => (
            <li key={key}>
              <div className="flex justify-center rounded-[24px] bg-field py-6">
                <Art />
              </div>
              <p aria-hidden="true" className="mt-5 font-display text-sm font-semibold text-accent tabular-nums">
                0{i + 1}
              </p>
              <h3 className="mt-1 font-display text-xl font-semibold tracking-[-0.02em]">{t(`steps.items.${key}.title`)}</h3>
              <p className="mt-1.5 leading-relaxed text-ink-2">{t(`steps.items.${key}.body`)}</p>
            </li>
          ))}
        </ol>
      </HomeSection>

      <section aria-labelledby="closing-title" className="mt-16 rounded-[28px] bg-panel p-6 text-panel-ink sm:mt-24 sm:p-10 lg:p-14">
        <h2 id="closing-title" className="font-display text-[clamp(2rem,5vw,3.25rem)] leading-[1] font-semibold tracking-[-0.04em]">
          {t("closing.title")}
          <span className="text-accent">.</span>
        </h2>
        <p className="mt-4 max-w-xl text-lg leading-relaxed text-panel-ink-2">{t("closing.body")}</p>
        <div className="mt-8">
          <HomeCtas tone="panel" />
        </div>
        <p className="mt-8 border-t border-panel-line pt-5 text-sm text-panel-ink-2">{t("closing.disclaimer")}</p>
      </section>
    </div>
  );
}
