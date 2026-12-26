import { Check, ClipboardList, LoaderCircle, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { findRoadmapTopic } from "../../data/roadmapTopics";
import { approveMilestoneProposal, readMilestoneProposals } from "../learning/milestoneProposalStore";
import { supabase } from "../supabase";
import { LoadingStatus, Skeleton } from "./LoadingSkeleton";

// Keep the local fixture and import tool out of production bundles.
const importDraft = import.meta.env.DEV && ["localhost", "127.0.0.1", "[::1]"].includes(new URL(supabase.supabaseUrl).hostname)
  ? async () => {
    const { importServerProposal } = await import("../../scripts/importMilestoneProposal.js");
    return importServerProposal(supabase);
  }
  : null;

export default function MilestoneProposals({ userId }) {
  const dialog = useRef(null);
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button" aria-haspopup="dialog" aria-label="Milestone proposals"
        className="grid min-h-6 min-w-6 place-items-center text-muted hover:text-fg"
        onClick={() => {
          setOpen(true);
          dialog.current.showModal();
        }}
      >
        <ClipboardList aria-hidden="true" className="size-4 min-[375px]:hidden" />
        <span className="max-[375px]:sr-only">Proposals</span>
      </button>
      <dialog
        ref={dialog} aria-labelledby="proposals-title" onClose={() => setOpen(false)}
        className="pointer-events-auto m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-xl overflow-hidden rounded-lg border border-line bg-surface text-sm text-fg shadow-xl backdrop:bg-black/50 open:flex open:flex-col"
      >
        <div className="flex items-center justify-between gap-2 border-b border-line px-5 py-3">
          <h2 id="proposals-title" className="text-lg font-semibold">Milestone proposals</h2>
          <button type="button" className="-me-2 grid size-9 place-items-center rounded-md text-muted hover:bg-surface-raised hover:text-fg"
            aria-label="Close milestone proposals" onClick={() => dialog.current.close()}>
            <X aria-hidden="true" className="size-5" />
          </button>
        </div>
        {open && <ProposalReview userId={userId} />}
      </dialog>
    </>
  );
}

function ProposalReview({ userId }) {
  const [rows, setRows] = useState(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [selected, setSelected] = useState(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const pending = useRef(false);
  const proposal = rows?.find(({ id }) => id === selected) ?? rows?.[0];

  useEffect(() => {
    let active = true;
    readMilestoneProposals(supabase, userId).then(
      (data) => { if (active) setRows(data); },
      () => { if (active) setError("Could not load proposals."); },
    );
    return () => { active = false; };
  }, [userId, loadAttempt]);

  async function save(action) {
    if (pending.current) return;
    pending.current = true;
    setBusy(action);
    setError("");
    try {
      const saved = action === "import" ? await importDraft() : await approveMilestoneProposal(supabase, proposal.id);
      setRows((current) => [saved, ...current.filter((row) => row.id !== saved.id)]);
      setSelected(saved.id);
    } catch {
      setError(action === "import" ? "Could not import the draft. Please try again." : "Could not approve. Please try again.");
    } finally {
      pending.current = false;
      setBusy("");
    }
  }

  if (!rows) {
    return error ? (
      <div className="flex flex-wrap items-center gap-3 p-5">
        <p className="text-error" role="alert">{error}</p>
        <button type="button" className="min-h-8 underline" onClick={() => {
          setError("");
          setLoadAttempt((count) => count + 1);
        }}>Retry</button>
      </div>
    ) : (
      <div className="grid gap-4 p-5">
        <LoadingStatus>Loading proposals…</LoadingStatus>
        <Skeleton className="h-6 w-3/4" />
        <Skeleton className="h-12" />
        <Skeleton className="h-12" />
      </div>
    );
  }

  return (
    <>
      <div key={proposal?.id} className="min-h-0 overflow-y-auto overscroll-contain p-5 [scrollbar-width:thin]"
        tabIndex={0} role="region" aria-label="Proposal details">
        {rows.length > 1 && (
          <select aria-label="Choose proposal" className="mb-4 w-full rounded-md border border-line bg-bg p-2"
            value={proposal.id} disabled={Boolean(busy)}
            onChange={(event) => { setSelected(event.target.value); setError(""); }}>
            {rows.map(({ id, draft }) => <option key={id} value={id}>{draft.title}</option>)}
          </select>
        )}
        {proposal ? <ProposalDetails draft={proposal.draft} /> : <p>No milestone proposals yet.</p>}
      </div>
      <div className="grid gap-2 border-t border-line px-5 py-3 empty:hidden">
        {proposal && <p className="text-muted">After approval, new tasks unlock when you finish every step of the previous milestone. Saved tasks stay in place.</p>}
        {error && <p className="text-error" role="alert">{error}</p>}
        {(proposal || importDraft) && <div className="flex flex-wrap items-center gap-3">
          <span role="status" className="flex items-center gap-1.5 font-medium">
            {busy && <LoaderCircle aria-hidden="true" className="size-4 motion-safe:animate-spin" />}
            {busy === "import" ? "Importing…" : busy ? "Approving…" : proposal?.status === "approved"
              ? <><Check aria-hidden="true" className="size-4" />Approved</>
              : proposal && "Pending"}
          </span>
          {importDraft && (
            <button type="button" className="min-h-8 text-muted underline hover:text-fg"
              aria-disabled={Boolean(busy)} onClick={() => save("import")}>Import server draft</button>
          )}
          {proposal?.status === "pending" && (
            <button type="button" aria-disabled={Boolean(busy)} onClick={() => save("approve")}
              className="ms-auto min-h-11 rounded-md bg-fg px-4 py-2 font-semibold text-bg aria-disabled:cursor-wait">
              Approve
            </button>
          )}
        </div>}
      </div>
    </>
  );
}

function topicTitle(id) {
  return findRoadmapTopic(id)?.title ?? id;
}

function ProposalDetails({ draft }) {
  return (
    <article className="grid gap-5 [overflow-wrap:anywhere]">
      <header>
        {draft.predecessors.length > 0 && (
          <p className="mb-1 text-muted">
            After {draft.predecessors.map((id) => id === "contact-form" ? "the contact form milestone" : id.replaceAll("-", " ")).join(", ")}
          </p>
        )}
        <h3 className="text-xl leading-snug font-semibold">{draft.title}</h3>
        <p className="mt-2">{draft.outcome}</p>
      </header>
      <section>
        <h4 className="mb-1 font-semibold">Why this helps</h4>
        <p>{draft.why}</p>
      </section>
      <section>
        <h4 className="font-semibold">Learning order</h4>
        <ol className="ms-5 list-decimal divide-y divide-line marker:text-muted">
          {draft.steps.map(({ topicId, prerequisites }) => (
            <li key={topicId} className="py-2 ps-1">
              {topicTitle(topicId)}
              {prerequisites.length > 0 && (
                <p className="mt-0.5 text-xs text-muted">Requires {prerequisites.map(topicTitle).join(", ")}</p>
              )}
            </li>
          ))}
        </ol>
      </section>
      <details className="rounded-md border border-line bg-bg px-3">
        <summary className="cursor-pointer py-3 font-semibold">Practical exercise</summary>
        <p className="pb-3 leading-relaxed whitespace-pre-line">{draft.practicalExercise}</p>
      </details>
      <section>
        <h4 className="mb-1 font-semibold">Done when</h4>
        <p>{draft.stoppingCondition}</p>
      </section>
    </article>
  );
}
