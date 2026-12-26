export function Skeleton({ className = "" }) {
  return <span aria-hidden="true" className={`skeleton ${className}`} />;
}

export function LoadingStatus({ children }) {
  return <span role="status" className="sr-only">{children}</span>;
}

export function TaskGroupsSkeleton({ groups = 3, history = false }) {
  const widths = ["w-3/5", "w-2/5", "w-1/2"];

  return (
    <div aria-hidden="true" className="grid gap-4">
      {widths.slice(0, groups).map((width, index) => (
        <div key={width}>
          <div className="flex h-4 items-center px-3">
            <Skeleton className={`h-2.5 ${index === 1 ? "w-8" : "w-16"}`} />
          </div>
          <div className="flex items-center gap-3 px-3 py-1">
            <Skeleton className={history ? "size-[18px] shrink-0" : "size-4 shrink-0"} />
            <span className="flex h-6 flex-1 items-center">
              <Skeleton className={`h-3.5 max-w-full ${width}`} />
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}
