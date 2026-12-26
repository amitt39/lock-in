import { Check, LoaderCircle, Target, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { readLearningGoal, saveLearningGoal } from "../learning/learningGoalStore";
import { supabase } from "../supabase";
import { LoadingStatus, Skeleton } from "./LoadingSkeleton";
import styles from "./LearningGoal.module.css";

const suggestion = {
  targetRole: "Junior Full-Stack Developer",
  primaryGoal: "Become employable as early as possible",
  targetDate: null,
};

const fieldClass = "min-h-11 w-full min-w-0 rounded-md border border-muted/80 bg-bg px-3 py-2 text-base font-normal text-fg aria-invalid:border-error-line focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fg read-only:cursor-wait";

export default function LearningGoal({ userId }) {
  const dialog = useRef(null);
  const [status, setStatus] = useState("closed");
  const [goal, setGoal] = useState(null);

  useEffect(() => {
    if (status !== "loading") return;
    let active = true;
    readLearningGoal(supabase, userId).then(
      (saved) => {
        if (!active) return;
        setGoal(saved);
        setStatus("ready");
      },
      () => { if (active) setStatus("failed"); },
    );
    return () => { active = false; };
  }, [status, userId]);

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        className="ms-auto flex min-h-6 items-center gap-1.5 text-muted hover:text-fg"
        onClick={() => {
          setStatus("loading");
          dialog.current.showModal();
        }}
      >
        <Target aria-hidden="true" className="size-4" />
        Learning goal
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="goal-title"
        onClose={() => setStatus("closed")}
        className="pointer-events-auto m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-1rem)] max-w-md min-w-0 overflow-x-hidden overflow-y-auto rounded-lg border border-line bg-surface p-4 text-sm text-fg shadow-xl backdrop:bg-black/50 sm:p-6"
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 id="goal-title" className="text-xl font-semibold">Learning goal</h2>
          <button
            type="button"
            aria-label="Close learning goal"
            className="-me-2 grid size-9 shrink-0 place-items-center rounded-md text-muted hover:bg-surface-raised hover:text-fg"
            onClick={() => dialog.current.close()}
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        </div>
        <LoadingStatus>{status === "loading" ? "Loading your learning goal…" : ""}</LoadingStatus>
        {status === "loading" && (
          <div className="grid gap-4">
            {["h-11", "h-17", "h-11"].map((height, index) => (
              <div key={index} className="grid gap-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className={height} />
              </div>
            ))}
            <Skeleton className="mt-6 h-11 w-28 justify-self-end" />
          </div>
        )}
        {status === "failed" && (
          <div className="flex flex-wrap items-center gap-3">
            <p role="alert" className="text-error">Could not load your learning goal.</p>
            <button type="button" className="min-h-8 underline" onClick={() => {
              dialog.current.focus();
              setStatus("loading");
            }}>Retry</button>
          </div>
        )}
        {status === "ready" && <GoalForm userId={userId} goal={goal} />}
      </dialog>
    </>
  );
}

function GoalForm({ userId, goal }) {
  const [draft, setDraft] = useState(goal ?? suggestion);
  const [hasGoal, setHasGoal] = useState(goal !== null);
  const [saveStatus, setSaveStatus] = useState("idle");
  const [error, setError] = useState(null);
  const submitting = useRef(false);
  const saving = saveStatus === "saving";

  function edit(field, value) {
    setDraft({ ...draft, [field]: value });
    setSaveStatus("idle");
    setError(null);
  }

  async function save(event) {
    event.preventDefault();
    if (submitting.current) return;
    const missing = ["targetRole", "primaryGoal"].find((field) => !draft[field].trim());
    if (missing) {
      setError({ field: missing, message: missing === "targetRole" ? "Enter a target role." : "Enter a primary goal." });
      event.currentTarget.elements[missing].focus();
      return;
    }
    if (!event.currentTarget.elements.targetDate.reportValidity()) return;
    submitting.current = true;
    setSaveStatus("saving");
    setError(null);
    try {
      const result = await saveLearningGoal(supabase, userId, draft);
      setHasGoal(true);
      setDraft(result);
      setSaveStatus("saved");
    } catch {
      setSaveStatus("idle");
      setError({ message: "Could not save your goal. Please try again." });
    } finally {
      submitting.current = false;
    }
  }

  return (
    <form className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4" onSubmit={save} noValidate>
      {!hasGoal && <p className="text-muted">Edit these suggestions or save them as they are.</p>}
      <label className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1.5 font-medium">
        Target role
        <input
          className={fieldClass} name="targetRole" required readOnly={saving}
          value={draft.targetRole} onChange={(event) => edit("targetRole", event.target.value)}
          aria-invalid={error?.field === "targetRole"}
          aria-describedby={error?.field === "targetRole" ? "goal-error" : undefined}
        />
      </label>
      <label className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1.5 font-medium">
        Primary goal
        <textarea
          className={`${fieldClass} resize-y`} rows={2} name="primaryGoal" required readOnly={saving}
          value={draft.primaryGoal} onChange={(event) => edit("primaryGoal", event.target.value)}
          aria-invalid={error?.field === "primaryGoal"}
          aria-describedby={error?.field === "primaryGoal" ? "goal-error" : undefined}
        />
      </label>
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1.5">
        <div className="flex min-h-6 flex-wrap items-center justify-between gap-x-2">
          <label htmlFor="goal-date" className="font-medium">Target date <span className="text-muted">(optional)</span></label>
          {draft.targetDate && (
            <button type="button" aria-label="Clear target date" className="min-h-6 underline" disabled={saving}
              onClick={(event) => {
                edit("targetDate", null);
                event.currentTarget.form.elements.targetDate.focus();
              }}>Clear</button>
          )}
        </div>
        <input
          id="goal-date" name="targetDate" type="date" className={fieldClass + " " + styles.dateField} readOnly={saving}
          value={draft.targetDate ?? ""} onChange={(event) => edit("targetDate", event.target.value || null)}
          aria-describedby="goal-date-hint"
        />
        <p id="goal-date-hint" className="text-muted">This date is for planning only.</p>
      </div>
      <p role="alert" id="goal-error" className="rounded-md bg-error-surface px-3 py-2 text-error wrap-anywhere empty:hidden">
        {error?.message}
      </p>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span role="status" className="flex items-center gap-1.5">
          {saving ? <span className="sr-only">Saving goal…</span> : saveStatus === "saved" && (
            <><Check aria-hidden="true" className="size-4" />Goal saved</>
          )}
        </span>
        <button type="submit" aria-disabled={saving}
          className="flex min-h-11 items-center justify-center gap-2 rounded-md bg-fg px-4 py-2 font-semibold text-bg aria-disabled:cursor-wait">
          {saving && <LoaderCircle aria-hidden="true" className="size-4 motion-safe:animate-spin" />}
          {saving ? "Saving…" : "Save goal"}
        </button>
      </div>
    </form>
  );
}
