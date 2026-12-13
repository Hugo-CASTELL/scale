import type { ReactNode } from "react";

/** A home page section: hairline on top, an eyebrow, a display h2, an optional intro, then the content. */
export function HomeSection({ id, eyebrow, title, intro, children }: { id: string; eyebrow: string; title: string; intro?: string; children: ReactNode }) {
  return (
    <section aria-labelledby={`${id}-title`} className="mt-16 border-t border-line pt-10 sm:mt-24 sm:pt-14">
      <p className="caps text-ink-2">{eyebrow}</p>
      <h2 id={`${id}-title`} className="mt-3 max-w-3xl font-display text-[clamp(2rem,5vw,3.25rem)] leading-[1] font-semibold tracking-[-0.04em]">
        {title}
        <span className="text-accent">.</span>
      </h2>
      {intro && <p className="mt-4 max-w-2xl text-lg leading-relaxed text-ink-2">{intro}</p>}
      <div className="mt-8 sm:mt-10">{children}</div>
    </section>
  );
}
