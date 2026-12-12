import { getTranslations } from "next-intl/server";
import { SignInRequired } from "@/components/auth/SignInRequired";
import { Link } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/auth/dal";

/** Behind the session: signed-out visitors get the sign-in prompt. The logging form comes later. */
export async function QuickLogContent() {
  const user = await getCurrentUser();
  const t = await getTranslations("QuickLog");
  if (!user) {
    return <SignInRequired title={t("signInRequired.title")} body={t("signInRequired.body")} cta={t("signInRequired.cta")} />;
  }
  return (
    <div className="max-w-2xl rounded-[24px] border border-dashed border-line p-5 sm:p-7">
      <p className="text-ink-2">{t("empty")}</p>
      <Link href="/dashboard" className="focus-ring mt-4 inline-block rounded font-medium underline underline-offset-4 hover:text-accent">
        {t("dashboard")}
      </Link>
    </div>
  );
}
