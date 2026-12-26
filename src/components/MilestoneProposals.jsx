import { ArrowLeft, Check, ChevronRight, ClipboardList, LoaderCircle, X } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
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
        className="pointer-events-auto m-auto max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1rem)] max-w-208 sm:w-[calc(100%-2rem)] overflow-hidden rounded-lg border border-line bg-surface text-sm text-fg shadow-xl backdrop:bg-black/50 open:flex open:flex-col"
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-4 py-2 sm:px-5">
          <h2 id="proposals-title" className="flex min-w-0 items-center gap-2 text-lg font-semibold">
            <ClipboardList aria-hidden="true" className="size-5 shrink-0 text-muted" /> Milestone proposals
          </h2>
          <button type="button" className="grid size-10 shrink-0 place-items-center rounded-md text-muted hover:bg-surface-raised hover:text-fg"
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
  const [onDetails, setOnDetails] = useState(false);
  const detailsRef = useRef(null);
  const listRef = useRef(null);
  const restoreSelection = useRef(false);
  const proposal = rows?.find(({ id }) => id === selected) ?? rows?.[0];

  useEffect(() => {
    let active = true;
    readMilestoneProposals(supabase, userId).then(
      (data) => { if (active) setRows(data); },
      () => { if (active) setError("Could not load proposals."); },
    );
    return () => { active = false; };
  }, [userId, loadAttempt]);

  useLayoutEffect(() => {
    if (onDetails) detailsRef.current?.focus({ preventScroll: true });
    else if (restoreSelection.current) {
      restoreSelection.current = false;
      listRef.current?.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
    }
  }, [onDetails, selected]);

  function openProposal(id) {
    setSelected(id);
    setError("");
    setOnDetails(true);
  }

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

  if (!proposal && !importDraft) {
    return <p className="p-5 text-muted">No milestone proposals yet.</p>;
  }

  const hasList = rows.length > 1;
  const showDetails = !hasList || onDetails;
  const predecessors = proposal?.draft.predecessors.map((id) => (
    rows.find(({ draft }) => draft.id === id)?.draft.title ??
    (id === "contact-form" ? "the contact form milestone" : "the previous milestone")
  ));

  return (
    <div className={hasList
      ? "grid min-h-0 min-w-0 flex-1 overflow-hidden md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]"
      : "flex min-h-0 min-w-0 flex-1 flex-col"}>
      {hasList && (
        <div ref={listRef} className={showDetails
          ? "hidden min-h-0 overflow-y-auto border-line p-3 md:block md:border-e"
          : "min-h-0 overflow-y-auto border-line p-3 md:border-e"}>
          <ul aria-label="Proposals" className="grid min-w-0 gap-1">
            {rows.map((item) => (
              <li key={item.id} className="min-w-0">
                <button type="button" aria-pressed={proposal.id === item.id} disabled={Boolean(busy)}
                  onClick={() => openProposal(item.id)}
                  className="flex min-h-12 w-full min-w-0 items-center gap-3 rounded-md p-3 text-start hover:bg-surface-raised aria-pressed:bg-surface-raised">
                  <span className="grid min-w-0 flex-1 gap-1">
                    <span className="font-semibold wrap-anywhere">{item.draft.title}</span>
                    <ProposalStatus status={item.status} />
                  </span>
                  <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className={showDetails ? "flex min-h-0 min-w-0 flex-1 flex-col" : "hidden min-h-0 min-w-0 md:flex md:flex-col"}>
        <div key={proposal?.id}
          className="min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-4 pt-4 pb-5 sm:px-6 [scrollbar-width:thin]"
          tabIndex={0} role="region" aria-label="Proposal details">
          {hasList && (
            <button type="button"
              className="mb-2 inline-flex min-h-10 items-center gap-2 text-muted hover:text-fg md:hidden"
              onClick={() => { restoreSelection.current = true; setOnDetails(false); }}>
              <ArrowLeft size={16} aria-hidden="true" />
              All proposals
            </button>
          )}
          {proposal ? <ProposalDetails proposal={proposal} predecessors={predecessors} titleRef={detailsRef} /> :
            <p>No milestone proposals yet.</p>}
        </div>
        {(error || importDraft || proposal?.status === "pending" || busy) && (
          <div className="grid shrink-0 min-w-0 gap-2 border-t border-line bg-surface px-4 py-3 sm:px-6">
            {error && <p className="text-error wrap-anywhere" role="alert">{error}</p>}
            {proposal?.status === "pending" && (
              <p className="text-xs text-muted">Unlocks after you finish the previous milestone.</p>
            )}
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              {busy && <span role="status" className="flex items-center gap-1.5 text-muted">
                <LoaderCircle aria-hidden="true" className="size-4 motion-safe:animate-spin" />
                {busy === "import" ? "Importing…" : "Approving…"}
              </span>}
              {importDraft && (
                <button type="button" className="min-h-8 text-muted underline hover:text-fg"
                  aria-disabled={Boolean(busy)} onClick={() => save("import")}>Import server draft</button>
              )}
              {proposal?.status === "pending" && (
                <button type="button" aria-disabled={Boolean(busy)} onClick={() => save("approve")}
                  className="flex min-h-11 w-full items-center justify-center rounded-md bg-fg px-4 py-2 font-semibold text-bg aria-disabled:cursor-wait sm:ms-auto sm:w-auto">
                  Approve
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function ProposalStatus({ status }) {
  const approved = status === "approved";
  return (
    <span className="inline-flex w-fit max-w-full items-center gap-1 rounded-full border border-line px-2 py-0.5 text-xs text-muted">
      {approved && <Check aria-hidden="true" className="size-3 shrink-0" />}
      {approved ? "Approved" : "Pending"}
    </span>
  );
}

function topicTitle(id) {
  return findRoadmapTopic(id)?.title ?? id;
}

function ProposalDetails({ proposal, predecessors, titleRef }) {
  const { draft, status } = proposal;
  return (
    <article className="grid min-w-0 gap-4 wrap-anywhere">
      <header className="grid min-w-0 gap-2">
        <ProposalStatus status={status} />
        <h3 ref={titleRef} tabIndex={-1} className="text-xl leading-snug font-semibold focus:outline-none">{draft.title}</h3>
        {predecessors.length > 0 && <p className="text-xs text-muted">After {predecessors.join(", ")}</p>}
        <p>{draft.outcome}</p>
      </header>
      <section className="grid gap-1 rounded-md border border-line bg-bg px-3 py-3">
        <h4 className="font-semibold">Done when</h4>
        <p className="text-muted">{draft.stoppingCondition}</p>
      </section>
      <section className="grid gap-1">
        <h4 className="font-semibold">Why this helps</h4>
        <p className="text-muted">{draft.why}</p>
      </section>
      <div className="divide-y divide-line border-y border-line">
        <details>
          <summary className="min-h-11 cursor-pointer py-3 font-semibold">
            Learning order <span className="ms-2 text-xs font-normal text-muted">{draft.steps.length} steps</span>
          </summary>
          <ol className="ms-5 list-decimal divide-y divide-line pb-2 marker:text-muted">
            {draft.steps.map(({ topicId, prerequisites }) => (
              <li key={topicId} className="py-2 ps-1">
                {topicTitle(topicId)}
                {prerequisites.length > 0 && (
                  <p className="mt-0.5 text-xs text-muted">Requires {prerequisites.map(topicTitle).join(", ")}</p>
                )}
              </li>
            ))}
          </ol>
        </details>
        <details>
          <summary className="min-h-11 cursor-pointer py-3 font-semibold">Practical exercise</summary>
          <p className="pb-3 leading-relaxed whitespace-pre-line">{draft.practicalExercise}</p>
        </details>
      </div>
    </article>
  );
}
