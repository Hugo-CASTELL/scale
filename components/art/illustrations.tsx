/* Small line illustrations shared by the quizzes and the home page. Pure SVG: no client code. */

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
