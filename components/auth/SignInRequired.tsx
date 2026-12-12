import type { ReactNode } from "react";
import { SignInDialog } from "@/components/auth/SignInDialog";
import { enabledProviders } from "@/lib/auth/env";

/** What a signed-out visitor sees in place of a private page: why to sign in, and the button. */
export function SignInRequired({ title, body, cta, children }: { title: string; body: string; cta: string; children?: ReactNode }) {
  return (
    <div className="max-w-2xl rounded-[24px] border border-line p-5 sm:p-7">
      <h2 className="font-display text-2xl font-semibold tracking-[-0.03em]">
        {title}
        <span className="text-accent">.</span>
      </h2>
      <p className="mt-3 text-ink-2">{body}</p>
      <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
        <SignInDialog
          providers={enabledProviders()}
          label={cta}
          triggerClassName="focus-ring inline-flex min-h-10 items-center rounded-full bg-ink px-5 font-medium text-paper"
        />
        {children}
      </div>
    </div>
  );
}
