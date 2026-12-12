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

const svgProps = { "aria-hidden": true, viewBox: "0 0 240 120", className: "h-28 w-auto text-ink sm:h-32" } as const;

/** Energy balance: what you eat against what you burn. */
export function BalanceArt() {
  return (
    <svg {...svgProps} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M120 22v80M84 110h72" />
      <path d="M40 40h160" />
      <circle cx="120" cy="22" r="5" fill="currentColor" />
      <path d="M40 40l-22 38h44zM200 40l-22 38h44z" strokeLinejoin="round" />
      <rect x="22" y="64" width="36" height="14" rx="4" className="fill-warm stroke-warm" />
      <rect x="182" y="58" width="36" height="20" rx="4" className="fill-accent stroke-accent" />
    </svg>
  );
}

/** A weight trend reaching its target line. */
export function TrendArt() {
  const points: [number, number][] = [
    [20, 30], [44, 38], [68, 34], [92, 50], [116, 56], [140, 62], [164, 74], [188, 78], [212, 86],
  ];
  return (
    <svg {...svgProps} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 108h216" className="stroke-line" />
      <path d="M12 88h216" strokeDasharray="4 6" className="stroke-accent" />
      <path d="M20 28L212 86" strokeWidth="3" className="stroke-accent" opacity="0.35" />
      {points.map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r="4" fill="currentColor" stroke="none" />
      ))}
    </svg>
  );
}

/** Sliders: everything can be tuned. */
export function TuneArt() {
  const rows: { y: number; knob: number; tone: string }[] = [
    { y: 28, knob: 160, tone: "fill-accent" },
    { y: 60, knob: 80, tone: "fill-warm" },
    { y: 92, knob: 128, tone: "fill-ink" },
  ];
  return (
    <svg {...svgProps} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      {rows.map((r) => (
        <g key={r.y}>
          <path d={`M24 ${r.y}h192`} className="stroke-line" strokeWidth="6" />
          <path d={`M24 ${r.y}H${r.knob}`} strokeWidth="6" />
          <circle cx={r.knob} cy={r.y} r="10" className={`${r.tone} stroke-paper`} strokeWidth="3" />
        </g>
      ))}
    </svg>
  );
}

/** A plate shared out in three: protein, fat and carbs. */
export function PlateArt() {
  return (
    <svg {...svgProps} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="120" cy="60" r="50" />
      <circle cx="120" cy="60" r="38" className="stroke-line" />
      {/* Protein a third, fat a quarter, carbs the rest (clockwise from the top). */}
      <path d="M120 60V26A34 34 0 0 1 149.4 77Z" className="fill-accent stroke-accent" />
      <path d="M120 60L149.4 77A34 34 0 0 1 103 89.4Z" className="fill-warm stroke-warm" />
      <path d="M120 60L103 89.4A34 34 0 0 1 120 26Z" fill="currentColor" />
      <path d="M36 24v72M30 24v16a6 6 0 0 0 12 0V24M204 24c10 8 10 32 0 40v32" />
    </svg>
  );
}
