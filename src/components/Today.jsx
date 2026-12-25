import { useEffect, useState } from "react";
import { learningPrompt, trackTitles } from "../../data/topics";
import { streak, todayIds } from "../../data/today";
import useStudy from "../useStudy";

const KEY = "lock-in:today";

function load() {
  try {
    return JSON.parse(localStorage.getItem(KEY));
  } catch {
    return null;
  }
}

export default function Today() {
  const { study, plan, day, saveFailed, toggleCompleted } = useStudy();
  const { completed, completedOn } = study;
  const [saved, setSaved] = useState(load);
  const [copied, setCopied] = useState(null);
  const ids = todayIds(saved, plan, completed, day);
  if (saved?.day !== day) setSaved({ day, ids });

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(saved));
    } catch {
      // The list is rebuilt on the next visit.
    }
  }, [saved]);

  const byId = new Map(plan.items.map((item) => [item.id, item]));
  const today = ids.map((id) => byId.get(id)).filter(Boolean);
  const topics = plan.items.filter((item) => !item.kind && !item.problemId);
  const core = topics.filter((item) => item.stage === "job-first");
  const count = (list) => list.filter((item) => completed.has(item.id)).length;

  async function copy(item) {
    try {
      await navigator.clipboard.writeText(learningPrompt(item, completed));
      setCopied(item.id);
    } catch {
      setCopied(null);
    }
  }

  return (
    <main className="min-h-0 overflow-y-auto pb-8">
      <p className="text-sm text-muted tabular-nums">
        Today {count(today)} / {today.length} · Core {count(core)} / {core.length} · All{" "}
        {count(topics)} / {topics.length} · Streak {streak(completedOn, day)}
      </p>
      {saveFailed && <p role="alert">Progress could not be saved on this device.</p>}
      {Object.entries(trackTitles).map(([track, title]) => {
        const group = today.filter((item) => item.track === track);
        if (!group.length) return null;
        const all = topics.filter((item) => item.track === track);
        return (
          <section key={track} className="mt-6">
            <h2 className="flex justify-between border-b border-line pb-1 font-bold">
              {title}
              <span className="text-xs font-normal text-muted tabular-nums">
                {count(all)} / {all.length}
              </span>
            </h2>
            <ul>
              {group.map((item) => (
                <li key={item.id} className="flex items-center gap-3 py-2">
                  <label className="flex min-w-0 flex-1 items-center gap-3">
                    <input
                      type="checkbox"
                      checked={completed.has(item.id)}
                      onChange={() => toggleCompleted(item.id)}
                    />
                    <span className={completed.has(item.id) ? "line-through" : ""}>
                      {item.title}
                    </span>
                  </label>
                  <button type="button" className="text-xs" onClick={() => copy(item)}>
                    {copied === item.id ? "Copied" : "Copy prompt"}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </main>
  );
}
