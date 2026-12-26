import {
  BrainCircuit,
  BriefcaseBusiness,
  CodeXml,
  Cpu,
  Layers3,
  Lightbulb,
  Network,
  Workflow,
} from "lucide-react";
import subjects from "../../data/subjects.js";
import { useEffect, useRef, useState } from "react";
import { supabase } from "../supabase";
import { setTopicCompletion } from "../learning/topicCompletionStore";
import { LoadingStatus } from "./LoadingSkeleton";
import TopicTree from "./TopicTree";

const subjectIcons = {
  "core-cs-subjects": Cpu,
  dsa: Workflow,
  "full-stack-development": CodeXml,
  "system-design": Network,
  "software-architecture": Layers3,
  "ai-concepts": Lightbulb,
  "ai-engineering": BrainCircuit,
  "projects-interview-preparation": BriefcaseBusiness,
};

const pageSize = 500;

async function loadCompletions(userId, signal) {
  const completed = new Set();
  let after;

  while (!signal.aborted) {
    let query = supabase
      .from("topic_completions")
      .select("topic_id")
      .eq("user_id", userId)
      .order("topic_id")
      .limit(pageSize)
      .abortSignal(signal);
    if (after !== undefined) query = query.gt("topic_id", after);
    const { data, error } = await query;
    if (error) throw error;
    for (const row of data) completed.add(row.topic_id);
    if (data.length === 0) break;
    after = data.at(-1).topic_id;
  }

  return completed;
}

export default function AllTopics({ userId, subjectId, moduleId, topicId, returnTo, topicReturnTo, onSelectSubject, onSelectModule, onSelectTopic, onBack }) {
  const [completed, setCompleted] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [saveError, setSaveError] = useState("");
  const pending = useRef(new Set());
  const [saving, setSaving] = useState(new Set());

  useEffect(() => {
    const controller = new AbortController();
    loadCompletions(userId, controller.signal).then(
      (ids) => {
        if (!controller.signal.aborted) setCompleted(ids);
      },
      () => {
        if (!controller.signal.aborted) setLoadError(true);
      },
    );
    return () => controller.abort();
  }, [userId, loadAttempt]);

  async function setTopicDone(topic, done) {
    if (pending.current.has(topic.id)) return;

    pending.current.add(topic.id);
    setSaving(new Set(pending.current));
    setSaveError("");
    try {
      await setTopicCompletion(supabase, { userId, topicId: topic.id, done });

      setCompleted((previous) => {
        const next = new Set(previous);
        if (done) next.add(topic.id);
        else next.delete(topic.id);
        return next;
      });
    } catch {
      setSaveError(`Could not save progress for “${topic.title}”. Please try again.`);
    } finally {
      pending.current.delete(topic.id);
      setSaving(new Set(pending.current));
    }
  }

  return (
    <main className="flex min-h-0 flex-col">
      <LoadingStatus>{completed === null && !loadError ? "Loading your progress…" : ""}</LoadingStatus>
      {completed === null && loadError ? (
        <div className="flex items-center gap-3 py-3 text-sm">
          <p role="alert">Could not load your progress.</p>
          <button type="button" className="underline" onClick={() => {
            setLoadError(false);
            setLoadAttempt((attempt) => attempt + 1);
          }}>
            Retry
          </button>
        </div>
      ) : (
        <>
          {saveError && <p role="alert" className="pb-2 text-sm">{saveError}</p>}
          <TopicTree
            subjects={subjects}
            icons={subjectIcons}
            completed={completed}
            saving={saving}
            onSetDone={setTopicDone}
            subjectId={subjectId}
            moduleId={moduleId}
            topicId={topicId}
            returnTo={returnTo}
            topicReturnTo={topicReturnTo}
            onSelectSubject={onSelectSubject}
            onSelectModule={onSelectModule}
            onSelectTopic={onSelectTopic}
            onBack={onBack}
          />
        </>
      )}
    </main>
  );
}
