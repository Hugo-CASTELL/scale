"use client";

import type { RefObject } from "react";

/** Explainer slide: an illustration, a display title, a short text and three or four key points. */
export function InfoSlide({
  title,
  body,
  points,
  art: Illustration,
  headingRef,
}: {
  title: string;
  body: string;
  points: string[];
  art: () => React.JSX.Element;
  headingRef: RefObject<HTMLHeadingElement | null>;
}) {
  return (
    <div className="flex flex-col gap-6 sm:gap-6">
      <div className="flex justify-center">
        <Illustration />
      </div>
      <h1 ref={headingRef} tabIndex={-1} className="font-display text-[clamp(2.25rem,9vw,3.25rem)] leading-[0.98] font-semibold tracking-[-0.045em] outline-none">
        {title}
        <span className="text-accent">.</span>
      </h1>
      <p className="text-lg leading-relaxed text-ink-2">{body}</p>
      <ul className="mt-4 grid gap-3">
        {points.map((p) => (
          <li key={p} className="flex items-start gap-3">
            <span aria-hidden="true" className="mt-0.5 grid size-6 flex-none place-items-center rounded-full bg-accent-soft text-accent">
              <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3.5 8.5l3 3 6-7" />
              </svg>
            </span>
            <span className="font-medium">{p}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
