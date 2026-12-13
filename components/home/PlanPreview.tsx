import { getFormatter, getTranslations } from "next-intl/server";

/** A sample plan: 140 g protein (560 kcal), 75 g fat (675 kcal), carbs fill the rest of 2,340 kcal. */
const KCAL = 2340;
const MACROS = [
  { key: "protein", grams: 140, kcalPerGram: 4, tone: "bg-accent" },
  { key: "fat", grams: 75, kcalPerGram: 9, tone: "bg-warm" },
  { key: "carbs", grams: 276, kcalPerGram: 4, tone: "bg-panel-ink" },
] as const;

/** Daily weigh-ins over three weeks: noisy, easing down toward the goal line. */
const WEIGH_INS = [18, 14, 20, 16, 22, 19, 25, 23, 21, 28, 26, 30, 27, 33, 31, 35, 32, 38, 36, 40, 39];

/**
 * The hero's picture of the product: a result card shaped like the quiz's, with example numbers.
 * Labelled as an example, and read out as one sentence so screen readers skip the drawing.
 */
export async function PlanPreview() {
  const t = await getTranslations("Home.preview");
  const tm = await getTranslations("Macros.results.macros");
  const format = await getFormatter();
  const [protein, fat, carbs] = MACROS;

  const step = 200 / (WEIGH_INS.length - 1);
  const points = WEIGH_INS.map((y, i) => [8 + i * step, y] as const);

  return (
    <figure className="relative rounded-[28px] bg-panel p-6 text-panel-ink shadow-[0_24px_56px_-28px_var(--panel-shadow)] sm:p-8">
      <figcaption className="sr-only">
        {t("summary", { kcal: format.number(KCAL), protein: protein.grams, fat: fat.grams, carbs: carbs.grams })}
      </figcaption>
      <div aria-hidden="true">
        <p className="caps inline-flex rounded-full border border-panel-line px-3 py-1 text-panel-ink-2">{t("badge")}</p>
        <p className="mt-5 font-display text-[clamp(3.5rem,16vw,5.5rem)] leading-none font-semibold tracking-[-0.05em] tabular-nums">{format.number(KCAL)}</p>
        <p className="caps mt-2 text-panel-ink-2">{t("unit")}</p>

        <div className="mt-6 flex h-3 gap-1 overflow-hidden rounded-full">
          {MACROS.map((m) => (
            <span key={m.key} className={`${m.tone} rounded-full`} style={{ flexGrow: m.grams * m.kcalPerGram }} />
          ))}
        </div>
        <dl className="mt-4 grid grid-cols-3 gap-3 text-sm">
          {MACROS.map((m) => (
            <div key={m.key}>
              <dt className="flex items-center gap-1.5 text-panel-ink-2">
                <span className={`size-2 rounded-full ${m.tone}`} />
                {tm(m.key)}
              </dt>
              <dd className="mt-0.5 font-medium tabular-nums">{t("grams", { value: m.grams })}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-6 border-t border-panel-line pt-4">
          <p className="caps text-panel-ink-2">{t("trend")}</p>
          <svg viewBox="0 0 216 52" className="mt-3 h-auto w-full" fill="none" strokeLinecap="round">
            <path d="M8 44H208" strokeDasharray="3 5" className="stroke-accent" strokeWidth="1.5" />
            <path d="M8 17C70 22 140 32 208 39" className="stroke-panel-ink" strokeWidth="2.5" />
            {points.map(([x, y]) => (
              <circle key={x} cx={x} cy={y} r="1.8" className="fill-panel-ink-2" />
            ))}
          </svg>
        </div>
      </div>
    </figure>
  );
}
