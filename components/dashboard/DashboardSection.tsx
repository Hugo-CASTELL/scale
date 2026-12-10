import type { ReactNode } from "react";

/**
 * Shell shared by every dashboard widget: a labelled landmark with a caps heading and an
 * optional actions slot. The heading takes focus programmatically (e.g. after a deletion).
 * New widgets go in DashboardContent as siblings, each behind its own <Suspense>.
 */
export function DashboardSection({
  id,
  title,
  actions,
  children,
  className = "",
}: {
  /** Stable id: the heading gets `${id}-heading`. */
  id: string;
  title: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const headingId = `${id}-heading`;
  return (
    <section id={id} aria-labelledby={headingId} className={`scroll-mt-6 ${className}`}>
      <div className="mb-4 flex min-h-10 flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
        <h2 id={headingId} tabIndex={-1} className="caps focus-ring rounded text-ink-2">
          {title}
        </h2>
        {actions}
      </div>
      {children}
    </section>
  );
}

/** Placeholder with the section's footprint while its data streams in. */
export function DashboardSectionSkeleton({ label }: { label: string }) {
  return (
    <div role="status" className="animate-pulse motion-reduce:animate-none">
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className="mb-4 h-10 border-b border-line" />
      <div aria-hidden="true" className="grid gap-6 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
        <div className="h-80 rounded-[24px] bg-field" />
        <div className="h-80 rounded-[24px] border border-line" />
      </div>
    </div>
  );
}
