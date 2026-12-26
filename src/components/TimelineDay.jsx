import { useId } from "react";
import { Skeleton, TaskGroupsSkeleton } from "./LoadingSkeleton";

const dividerClass = "mb-2.5 flex items-center gap-3 text-xs font-semibold tracking-wide text-muted uppercase";
const dividerLineClass = "h-px flex-1 bg-line";
const bodyClass = "px-2 py-3 sm:px-3 sm:py-4";

export function TimelineDaySkeleton() {
  return (
    <div aria-hidden="true">
      <div className={`${dividerClass} h-4`}>
        <span className={dividerLineClass} />
        <Skeleton className="h-2.5 w-16" />
        <span className={dividerLineClass} />
      </div>
      <div className={bodyClass}>
        <TaskGroupsSkeleton groups={2} history />
      </div>
    </div>
  );
}

export default function TimelineDay({ date, label, sectionRef, headingRef, className = "", children }) {
  const headingId = useId();

  return (
    <section ref={sectionRef} aria-labelledby={headingId} className={className}>
      <h2 ref={headingRef} tabIndex={headingRef ? -1 : undefined} id={headingId} className={dividerClass}>
        <span aria-hidden="true" className={dividerLineClass} />
        <time dateTime={date}>{label}</time>
        <span aria-hidden="true" className={dividerLineClass} />
      </h2>
      <div className={bodyClass}>
        {children}
      </div>
    </section>
  );
}
