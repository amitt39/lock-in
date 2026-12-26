import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { historyDateOffset, historyWithSamples, loadActivityHistory } from "../learning/activityHistory";
import { supabase } from "../supabase";
import TimelineDay from "./TimelineDay";
import { scrollToTimelineDay } from "./timelineScroll";
import TaskStatusMark from "./TaskStatusMark";

const monthAbbreviations = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

function formatHistoryDate(date) {
  const [year, month, day] = date.split("-");
  return `${day}.${monthAbbreviations[Number(month) - 1]}.${year}`;
}

export default function TodayHistory({ userId, date, slotNames, timelineRef, todayRef }) {
  const [history, setHistory] = useState(undefined);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const positioned = useRef(false);
  const previousTodayTop = useRef(null);
  const yesterday = historyDateOffset(date, -1);

  useEffect(() => {
    let active = true;
    loadActivityHistory(supabase, { userId, before: date }).then(
      (result) => { if (active) setHistory(result); },
      () => { if (active) setError(true); },
    );
    return () => { active = false; };
  }, [userId, date, attempt]);

  useLayoutEffect(() => {
    if (!history) return;
    const timeline = timelineRef.current;
    const today = todayRef.current;
    if (!timeline || !today) return;

    const todayTop = today.getBoundingClientRect().top;
    if (previousTodayTop.current !== null) {
      timeline.scrollTop += todayTop - previousTodayTop.current;
      previousTodayTop.current = null;
    } else if (!positioned.current) {
      scrollToTimelineDay(timeline, today);
      positioned.current = true;
    }
  }, [history, timelineRef, todayRef]);

  async function loadOlder() {
    if (loadingOlder || !history?.nextBefore) return;
    setLoadingOlder(true);
    setError(false);
    try {
      const result = await loadActivityHistory(supabase, { userId, before: history.nextBefore });
      previousTodayTop.current = todayRef.current?.getBoundingClientRect().top ?? null;
      setHistory((previous) => ({
        days: [...previous.days, ...result.days],
        nextBefore: result.nextBefore,
      }));
    } catch {
      setError(true);
    } finally {
      setLoadingOlder(false);
    }
  }

  function retry() {
    setError(false);
    setAttempt((value) => value + 1);
  }

  if (history === undefined) {
    return error ? (
      <div className="mb-4 flex items-center gap-3 px-3 py-1 text-sm">
        <p role="alert">Could not load past tasks.</p>
        <button type="button" onClick={retry} className="underline">Retry</button>
      </div>
    ) : <p role="status" className="sr-only">Loading past tasks…</p>;
  }

  const days = import.meta.env.DEV ? historyWithSamples(history.days, date) : history.days;
  if (days.length === 0 && !history.nextBefore) return null;

  return (
    <div className="mb-5 grid gap-5" aria-label="Past tasks">
      {history.nextBefore && (
        <div className="grid justify-items-center gap-1">
          <button type="button" className="text-sm text-muted hover:underline" disabled={loadingOlder} onClick={loadOlder}>
            {loadingOlder ? "Loading…" : "Load older tasks"}
          </button>
          {error && <p role="alert" className="text-sm">Could not load older tasks. Please try again.</p>}
        </div>
      )}
      {[...days].reverse().map((day) => {
        const label = day.date === yesterday ? "Yesterday" : formatHistoryDate(day.date);

        return (
          <TimelineDay key={day.date} date={day.date} label={label}>
            {day.items.length > 0
              ? <HistoryTaskGroups items={day.items} slotNames={slotNames} />
              : <p className="text-sm text-muted">No tasks were scheduled.</p>}
          </TimelineDay>
        );
      })}
    </div>
  );
}

function HistoryTaskGroups({ items, slotNames }) {
  const groups = new Map();
  for (const item of items) {
    if (!groups.has(item.slot)) groups.set(item.slot, []);
    groups.get(item.slot).push(item);
  }

  return (
    <div className="grid gap-4">
      {[...groups].map(([slot, tasks]) => (
        <section key={slot}>
          <h3 className="px-3 text-xs text-muted">{slotNames[slot] ?? slot}</h3>
          <ul className="grid list-none">
            {tasks.map((item) => {
              const done = item.status === "Completed" || item.status === "Read";

              return (
                <li key={item.id} className="flex items-start gap-3 px-3 py-1">
                  <TaskStatusMark done={done} className="mt-0.5 size-[18px] shrink-0 text-fg" />
                  <div className="min-w-0">
                    {item.extra && <p className="text-xs text-muted">Extra</p>}
                    <p className="wrap-anywhere">{item.title}</p>
                    <span className="sr-only">{item.status}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
