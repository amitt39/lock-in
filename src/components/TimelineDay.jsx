import { useId } from "react";

export default function TimelineDay({ date, label, sectionRef, headingRef, className = "", children }) {
  const headingId = useId();

  return (
    <section ref={sectionRef} aria-labelledby={headingId} className={className}>
      <h2 ref={headingRef} tabIndex={headingRef ? -1 : undefined} id={headingId} className="mb-2.5 flex items-center gap-3 text-xs font-semibold tracking-wide text-muted uppercase">
        <span aria-hidden="true" className="h-px flex-1 bg-line" />
        <time dateTime={date}>{label}</time>
        <span aria-hidden="true" className="h-px flex-1 bg-line" />
      </h2>
      <div className="px-2 py-3 sm:px-3 sm:py-4">
        {children}
      </div>
    </section>
  );
}
