import { useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { ArrowDown, Check, ChevronDown, Copy } from "lucide-react";

const PAGE_SIZE = 100;
const PROGRESS_KEY = "lock-in:completed";

function loadProgress(topics) {
  try {
    const saved = JSON.parse(localStorage.getItem(PROGRESS_KEY));
    if (!Array.isArray(saved)) return new Set();

    // Ignore IDs that no longer belong to the curriculum.
    const ids = new Set(saved);
    return new Set(topics.filter(({ id }) => ids.has(id)).map(({ id }) => id));
  } catch {
    return new Set();
  }
}

function learningPrompt({ title, category, depth, prompt }) {
  if (prompt?.trim()) return prompt;

  if (depth === "awareness") {
    return `Give me a conceptual overview of ${title} in ${category}. Explain its purpose, the problem it solves, and typical use cases. Use a simple example to illustrate the idea. Cover its limitations and when to choose an alternative. Skip implementation details.`;
  }

  return `Help me master ${title} in ${category}. Explain how and why it works from first principles. Walk me through worked examples and a practical implementation step by step. Point out common mistakes. Then give me a hands-on exercise and a short quiz. Wait for my answers, assess my understanding, and explain any gaps.`;
}

function TopicPrompt({ topic }) {
  const prompt = learningPrompt(topic);
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(""), 1800);
    return () => clearTimeout(timer);
  }, [feedback]);

  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(prompt);
      setFeedback("Copied");
    } catch {
      setFeedback("Copy failed");
    }
  }

  return (
    <div className="mt-2 rounded-md bg-surface p-3 text-sm">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <span className="text-muted wrap-anywhere">
          {topic.category} · <span className="capitalize">{topic.depth}</span>
        </span>
        <button
          type="button"
          className="flex min-h-6 items-center gap-1 hover:underline"
          onClick={copyPrompt}
        >
          {feedback === "Copied" ? <Check size={14} /> : <Copy size={14} />}
          <span aria-live="polite">{feedback || "Copy prompt"}</span>
        </button>
      </div>
      <p className="whitespace-pre-wrap wrap-anywhere">{prompt}</p>
    </div>
  );
}

export default function TopicList({ topics }) {
  const [completed, setCompleted] = useState(() => loadProgress(topics));
  const [saveFailed, setSaveFailed] = useState(false);
  const [expandedId, setExpandedId] = useState(null);
  const [page, setPage] = useState(0);
  const start = page * PAGE_SIZE;
  const pageCount = Math.ceil(topics.length / PAGE_SIZE);

  function toggleCompleted(id) {
    const next = new Set(completed);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setCompleted(next);

    try {
      localStorage.setItem(PROGRESS_KEY, JSON.stringify([...next]));
      setSaveFailed(false);
    } catch {
      setSaveFailed(true);
    }
  }

  function togglePrompt(event, id) {
    // Closing a long prompt above this row can move it out of view.
    flushSync(() => setExpandedId(expandedId === id ? null : id));
    event.currentTarget.closest("li").scrollIntoView({ block: "nearest" });
  }

  function goToTopic(index, expand = false) {
    const { id } = topics[index];
    // Mount the destination page before moving keyboard focus.
    flushSync(() => {
      setPage(Math.floor(index / PAGE_SIZE));
      setExpandedId(expand ? id : null);
    });
    const button = document.getElementById(`topic-${id}`);
    button.focus({ preventScroll: true });
    button.scrollIntoView({ block: expand ? "start" : "center" });
  }

  function jumpToNext() {
    const next = topics.findIndex(({ id }) => !completed.has(id));
    if (next !== -1) goToTopic(next, true);
  }

  return (
    <main className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 py-4 text-sm">
        <p role="status" className="text-muted">
          {completed.size} of {topics.length} complete
        </p>
        <button
          type="button"
          className="flex min-h-6 items-center gap-1 enabled:hover:underline disabled:text-muted"
          onClick={jumpToNext}
          disabled={completed.size === topics.length}
        >
          Next incomplete <ArrowDown size={16} strokeWidth={1.5} />
        </button>
      </div>
      {saveFailed && (
        <p role="alert" className="mb-3 text-sm">
          Progress could not be saved on this device.
        </p>
      )}
      <ol
        start={start + 1}
        className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-y-contain pr-2"
      >
        {topics.slice(start, start + PAGE_SIZE).map((topic, offset) => {
          const { id, title } = topic;
          const expanded = expandedId === id;
          const checked = completed.has(id);

          return (
            <li
              key={id}
              className="shrink-0"
              aria-posinset={start + offset + 1}
              aria-setsize={topics.length}
            >
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  id={`topic-${id}`}
                  aria-expanded={expanded}
                  className="flex flex-1 items-center gap-2 text-left wrap-anywhere"
                  onClick={(event) => togglePrompt(event, id)}
                >
                  <span className={checked ? "text-muted line-through" : ""}>
                    {title}
                  </span>
                  <ChevronDown
                    size={14}
                    strokeWidth={1.5}
                    className={`shrink-0 text-muted ${expanded ? "rotate-180" : ""}`}
                  />
                </button>
                <label className="flex size-6 cursor-pointer items-center justify-end">
                  <input
                    type="checkbox"
                    aria-label={`Complete ${title}`}
                    className="cursor-pointer"
                    checked={checked}
                    onChange={() => toggleCompleted(id)}
                  />
                </label>
              </div>
              {expanded && <TopicPrompt topic={topic} />}
            </li>
          );
        })}
      </ol>
      {pageCount > 1 && (
        <nav
          aria-label="Topic pages"
          className="flex items-center justify-between py-4 text-sm"
        >
          <button
            type="button"
            className="min-h-6 enabled:hover:underline disabled:text-muted"
            disabled={page === 0}
            onClick={() => goToTopic(start - PAGE_SIZE)}
          >
            Previous
          </button>
          <span className="text-muted">
            Page {page + 1} of {pageCount}
          </span>
          <button
            type="button"
            className="min-h-6 enabled:hover:underline disabled:text-muted"
            disabled={page === pageCount - 1}
            onClick={() => goToTopic(start + PAGE_SIZE)}
          >
            Next
          </button>
        </nav>
      )}
    </main>
  );
}
