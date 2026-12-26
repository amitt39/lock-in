import { LoaderCircle } from "lucide-react";
import TaskStatusMark from "./TaskStatusMark";

export default function SavingCheckbox({ label, checked, saving, disabled = false, onChange }) {
  return (
    <span className="relative mt-1 size-4 shrink-0">
      <input
        type="checkbox"
        aria-label={label}
        checked={checked}
        disabled={saving || disabled}
        onChange={(event) => onChange(event.target.checked)}
        className={`block size-4 cursor-pointer appearance-none rounded-[3px] border border-muted bg-transparent checked:border-fg ${saving ? "opacity-0" : ""}`}
      />
      {checked && !saving && (
        <TaskStatusMark done className="pointer-events-none absolute inset-0 m-auto size-3 text-fg" />
      )}
      {saving && (
        <LoaderCircle
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 size-4 animate-spin text-fg motion-reduce:animate-none"
        />
      )}
      <span role="status" className="sr-only">{saving ? "Saving change…" : ""}</span>
    </span>
  );
}
