import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { historyDateOffset, historyWithSamples, loadActivityHistory } from "../learning/activityHistory";
import { supabase } from "../supabase";
import { LoadingStatus } from "./LoadingSkeleton";
import TimelineDay, { TimelineDaySkeleton } from "./TimelineDay";
import TaskStatusMark from "./TaskStatusMark";

const monthAbbreviations = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

function formatHistoryDate(date) {
  const [year, month, day] = date.split("-");
  return `${day}.${monthAbbreviations[Number(month) - 1]}.${year}`;
}

export default function TodayHistory({ userId, date, slotNames, timelineRef, todayRef }) {
  const [history, setHistory] = useState(undefined);
  const [loadErrorDate, setLoadErrorDate] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [olderStatus, setOlderStatus] = useState(null);
  const previousTodayTop = useRef(null);
  const olderRequest = useRef(null);
  const yesterday = historyDateOffset(date, -1);
  const loadError = loadErrorDate === date;
  const loading = history?.before !== date && !loadError;
  const loadingOlder = !loading && !loadError && olderStatus?.date === date && !olderStatus.error;
  const olderError = !loading && !loadError && olderStatus?.date === date && olderStatus.error;

  useEffect(() => {
    let active = true;
    loadActivityHistory(supabase, { userId, before: date }).then(
      (result) => {
        if (!active) return;
        previousTodayTop.current = todayRef.current?.getBoundingClientRect().top ?? null;
        setHistory({ ...result, before: date });
        setOlderStatus(null);
      },
      () => {
        if (!active) return;
        previousTodayTop.current = todayRef.current?.getBoundingClientRect().top ?? null;
        setLoadErrorDate(date);
        setOlderStatus(null);
      },
    );
    return () => {
      active = false;
      olderRequest.current = null;
    };
  }, [userId, date, attempt, todayRef]);

  useLayoutEffect(() => {
    const timeline = timelineRef.current;
    const today = todayRef.current;
    if (!timeline || !today || previousTodayTop.current === null) return;
    timeline.scrollTop += today.getBoundingClientRect().top - previousTodayTop.current;
    previousTodayTop.current = null;
  }, [history, loading, loadingOlder, timelineRef, todayRef]);

  async function loadOlder() {
    if (loading || loadError || olderRequest.current || !history?.nextBefore) return;
    const request = {};
    olderRequest.current = request;
    previousTodayTop.current = todayRef.current?.getBoundingClientRect().top ?? null;
    setOlderStatus({ date, error: false });

    let failed = false;
    try {
      const result = await loadActivityHistory(supabase, { userId, before: history.nextBefore });
      if (olderRequest.current !== request) return;
      setHistory((previous) => ({
        ...previous,
        days: [...previous.days, ...result.days],
        nextBefore: result.nextBefore,
      }));
    } catch {
      failed = true;
    } finally {
      if (olderRequest.current === request) {
        previousTodayTop.current = todayRef.current?.getBoundingClientRect().top ?? null;
        olderRequest.current = null;
        setOlderStatus(failed ? { date, error: true } : null);
      }
    }
  }

  function retry() {
    previousTodayTop.current = todayRef.current?.getBoundingClientRect().top ?? null;
    setLoadErrorDate(null);
    setAttempt((value) => value + 1);
  }

  const days = import.meta.env.DEV && history ? historyWithSamples(history.days, history.before) : history?.days ?? [];

  return (
    <>
      <LoadingStatus>{loading ? "Loading past tasks…" : loadingOlder ? "Loading older tasks…" : ""}</LoadingStatus>
      {(days.length > 0 || history?.nextBefore || loading || loadError) && (
        <div className="mb-5 grid gap-5" aria-label="Past tasks">
          {history?.nextBefore && (
            <div className="grid justify-items-center gap-1">
              <button
                type="button"
                className="text-sm text-muted hover:underline"
                disabled={loadingOlder || loading || loadError}
                onClick={loadOlder}
              >
                {loadingOlder ? "Loading…" : "Load older tasks"}
              </button>
              {olderError && <p role="alert" className="text-sm">Could not load older tasks. Please try again.</p>}
            </div>
          )}
          {loadingOlder && <TimelineDaySkeleton />}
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
          {loading && <TimelineDaySkeleton />}
          {loadError && (
            <div className="flex items-center gap-3 px-3 py-1 text-sm">
              <p role="alert">Could not load past tasks.</p>
              <button type="button" className="underline" onClick={retry}>Retry</button>
            </div>
          )}
        </div>
      )}
    </>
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
