import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

const tones = {
  paper: {
    primary: "bg-ink text-paper",
    primaryHint: "text-paper/70",
    secondary: "border border-line hover:border-ink",
    secondaryHint: "text-ink-2",
  },
  panel: {
    primary: "bg-panel-ink text-panel",
    primaryHint: "text-panel/70",
    secondary: "border border-panel-line hover:border-panel-ink",
    secondaryHint: "text-panel-ink-2",
  },
} as const;

/**
 * The home page's two ways in: the guided plan (primary) and the calculator (direct).
 * Two-line pills, full width and stacked on phones (thumb-sized), side by side from `sm`.
 */
export async function HomeCtas({ tone = "paper" }: { tone?: keyof typeof tones }) {
  const t = await getTranslations("Home.cta");
  const c = tones[tone];
  const base =
    "focus-ring group flex min-h-16 w-full items-center justify-between gap-4 rounded-[20px] px-5 py-3 transition-[transform,border-color] hover:-translate-y-0.5 motion-reduce:hover:translate-y-0 sm:w-auto sm:min-w-64";

  return (
    <div className="grid gap-3 sm:flex sm:flex-wrap">
      <Link href="/plan" className={`${base} ${c.primary}`}>
        <span className="flex flex-col">
          <span className="font-medium">{t("plan")}</span>
          <span className={`text-sm ${c.primaryHint}`}>{t("planHint")}</span>
        </span>
        <span aria-hidden="true" className="text-lg transition-transform group-hover:translate-x-0.5">
          →
        </span>
      </Link>
      <Link href="/tdee" className={`${base} ${c.secondary}`}>
        <span className="flex flex-col">
          <span className="font-medium">{t("tdee")}</span>
          <span className={`text-sm ${c.secondaryHint}`}>{t("tdeeHint")}</span>
        </span>
        <span aria-hidden="true" className="text-lg transition-transform group-hover:translate-x-0.5">
          →
        </span>
      </Link>
    </div>
  );
}
