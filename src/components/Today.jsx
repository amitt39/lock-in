import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowDown, LoaderCircle } from "lucide-react";
import { localPlanDate } from "../learning/dailyPlanStore";
import {
  fetchDailyFullStackExtras,
  latestExtrasComplete,
  readDailyFullStackExtras,
  requiredChecklistComplete,
} from "../learning/dailyFullStackExtras";
import { openTodayChecklist } from "../learning/openTodayChecklist";
import { completionKey, setTodayCompletion } from "../learning/todayChecklistStore";
import { supabase } from "../supabase";
import { LoadingStatus, TaskGroupsSkeleton } from "./LoadingSkeleton";
import TechNews from "./TechNews";
import SavingCheckbox from "./SavingCheckbox";
import TodayHistory from "./TodayHistory";
import TimelineDay from "./TimelineDay";
import { scrollToTimelineDay } from "./timelineScroll";
import styles from "./Today.module.css";

const slotNames = {
  "full-stack": "Full-Stack",
  dsa: "DSA",
  "ai-lesson": "AI Concepts",
  "tech-news": "Tech news",
  extras: "Extras",
};

export default function Today({ userId }) {
  const [date, setDate] = useState(localPlanDate);
  const timelineRef = useRef(null);
  const todayRef = useRef(null);
  const todayHeadingRef = useRef(null);
  const previousDayTop = useRef(null);
  const [showJump, setShowJump] = useState(false);

  useLayoutEffect(() => {
    const timeline = timelineRef.current;
    const today = todayRef.current;
    if (previousDayTop.current === null) {
      scrollToTimelineDay(timeline, today);
    } else {
      timeline.scrollTop += today.getBoundingClientRect().top - previousDayTop.current;
      previousDayTop.current = null;
    }
  }, [date]);

  useEffect(() => {
    const timeline = timelineRef.current;
    const today = todayRef.current;
    if (!timeline || !today) return;
    const observer = new IntersectionObserver(([entry]) => {
      setShowJump(Boolean(entry.rootBounds && !entry.isIntersecting &&
        entry.boundingClientRect.top >= entry.rootBounds.bottom));
    }, { root: timeline });
    observer.observe(today);
    return () => observer.disconnect();
  }, [date]);

  function jumpToToday() {
    const timeline = timelineRef.current;
    const today = todayRef.current;
    if (!timeline || !today) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    scrollToTimelineDay(timeline, today, reduceMotion ? "instant" : "smooth");
    todayHeadingRef.current?.focus({ preventScroll: true });
  }


  useEffect(() => {
    function refreshDate() {
      const nextDate = localPlanDate();
      if (document.visibilityState !== "visible" || nextDate === date) return;
      previousDayTop.current = todayRef.current?.getBoundingClientRect().top ?? null;
      setDate(nextDate);
    }
    window.addEventListener("focus", refreshDate);
    document.addEventListener("visibilitychange", refreshDate);
    return () => {
      window.removeEventListener("focus", refreshDate);
      document.removeEventListener("visibilitychange", refreshDate);
    };
  }, [date]);

  return (
    <>
      <main
        id="today-timeline"
        ref={timelineRef}
        className={`${styles.timeline} relative col-start-1 row-start-1 row-end-3 min-h-0 overflow-y-auto px-1 pb-4 [overflow-anchor:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden`}
      >
        <TodayHistory
          userId={userId}
          date={date}
          slotNames={slotNames}
          timelineRef={timelineRef}
          todayRef={todayRef}
        />
        <DailyChecklist
          key={date}
          userId={userId}
          date={date}
          todayRef={todayRef}
          todayHeadingRef={todayHeadingRef}
        />
      </main>
      {showJump && (
        <button
          type="button"
          onClick={jumpToToday}
          aria-controls="today-timeline"
          className="absolute end-3 bottom-5 z-10 inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-2 text-sm font-semibold text-fg shadow-sm hover:bg-surface-raised"
        >
          <ArrowDown aria-hidden="true" className="size-4" />
          Jump to Today
        </button>
      )}
    </>
  );
}

function DailyChecklist({ userId, date, todayRef, todayHeadingRef }) {
  const [checklist, setChecklist] = useState(undefined);
  const [loadError, setLoadError] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [saveError, setSaveError] = useState("");
  const [saving, setSaving] = useState(new Set());
  const [newsStatus, setNewsStatus] = useState(undefined);
  const [extras, setExtras] = useState(null);
  const [extrasLoadError, setExtrasLoadError] = useState(false);
  const [extrasAttempt, setExtrasAttempt] = useState(0);
  const [fetchingExtras, setFetchingExtras] = useState(false);
  const [extrasFetchError, setExtrasFetchError] = useState(false);
  const [noEligibleExtras, setNoEligibleExtras] = useState(false);
  const pending = useRef(new Set());
  const extrasRequest = useRef(false);

  useEffect(() => {
    let active = true;
    openTodayChecklist(supabase, { userId, date }).then(
      (saved) => { if (active) setChecklist(saved); },
      () => { if (active) setLoadError(true); },
    );
    return () => { active = false; };
  }, [userId, date, loadAttempt]);

  useEffect(() => {
    let active = true;
    readDailyFullStackExtras(supabase, [date]).then(
      (entries) => { if (active) setExtras(entries); },
      () => { if (active) setExtrasLoadError(true); },
    );
    return () => { active = false; };
  }, [userId, date, extrasAttempt]);

  const requiredDone = requiredChecklistComplete(checklist, newsStatus);
  const canFetchExtras = requiredDone && latestExtrasComplete(extras) && saving.size === 0;

  async function fetchMore() {
    if (!canFetchExtras || extrasRequest.current || pending.current.size) return;
    extrasRequest.current = true;
    setFetchingExtras(true);
    setExtrasFetchError(false);
    setNoEligibleExtras(false);
    try {
      const entries = await fetchDailyFullStackExtras(supabase, { date, count: extras.length });
      setExtras(entries);
      setNoEligibleExtras(entries.length === extras.length && latestExtrasComplete(entries));
    } catch {
      setExtrasFetchError(true);
    } finally {
      extrasRequest.current = false;
      setFetchingExtras(false);
    }
  }

  async function toggle(entry, done) {
    if (entry.slot === "extras" && extrasRequest.current) return;
    const key = completionKey(entry);
    if (pending.current.has(key)) return;
    pending.current.add(key);
    setSaving(new Set(pending.current));
    setSaveError("");

    try {
      await setTodayCompletion(supabase, { userId, date, entry, done });
      if (entry.slot === "extras") {
        setExtras((previous) => previous.map((item) => item.entry.task.id === entry.task.id
          ? { ...item, completed: done } : item));
        return;
      }
      setChecklist((previous) => {
        const completed = new Set(previous.completed);
        if (done) completed.add(key);
        else completed.delete(key);
        return { ...previous, completed };
      });
    } catch {
      setSaveError(`Could not save “${entry.task.title}”. Please try again.`);
    } finally {
      pending.current.delete(key);
      setSaving(new Set(pending.current));
    }
  }

  function retryLoad() {
    setLoadError(false);
    setLoadAttempt((attempt) => attempt + 1);
  }

  return (
    <TimelineDay date={date} label="Today" sectionRef={todayRef} headingRef={todayHeadingRef} className="min-h-[calc(100%-1.5rem)]">
      <LoadingStatus>{checklist === undefined && !loadError ? "Loading today's checklist…" : ""}</LoadingStatus>
      {loadError ? (
        <div className="flex items-center gap-3 py-3 text-sm">
          <p role="alert">Could not load today's checklist.</p>
          <button type="button" className="underline" onClick={retryLoad}>Retry</button>
        </div>
      ) : checklist === undefined ? (
        <TaskGroupsSkeleton />
      ) : checklist === null || (checklist.plan.tasks.length === 0 && checklist.plan.news_omitted) ? (
        <p className="py-3 text-sm text-muted">No tasks are scheduled for today.</p>
      ) : checklist.plan.tasks.length > 0 && (
        <TaskGroups
          tasks={checklist.plan.tasks}
          completed={checklist.completed}
          saving={saving}
          onToggle={toggle}
        />
      )}
      {!loadError && checklist !== undefined && !checklist?.plan.news_omitted && (
        <TechNews userId={userId} date={date} onStatusChange={setNewsStatus} />
      )}
      {!loadError && checklist && (
        <>
          <LoadingStatus>{requiredDone && extras === null && !extrasLoadError ? "Loading Full-Stack extras…" : ""}</LoadingStatus>
          {extras?.length > 0 && (
            <section className="mt-4">
              <h2 className="px-3 text-xs text-muted">{slotNames.extras}</h2>
              <ul className="grid list-none">
                {extras.map(({ entry, completed }) => (
                  <li key={entry.task.id}>
                    <TaskCheckbox
                      entry={entry}
                      done={completed}
                      saving={saving.has(completionKey(entry))}
                      disabled={fetchingExtras}
                      onToggle={toggle}
                    />
                  </li>
                ))}
              </ul>
            </section>
          )}
          {saveError && <p role="alert" className="mt-2 px-3 text-sm">{saveError}</p>}
          {extrasLoadError && (checklist.plan.tasks.length > 0 || !checklist.plan.news_omitted) && (
            <div className="mt-3 flex items-center gap-3 px-3 text-sm">
              <p role="alert">Could not load extras.</p>
              <button type="button" className="underline" onClick={() => {
                setExtrasLoadError(false);
                setExtrasAttempt((value) => value + 1);
              }}>Retry</button>
            </div>
          )}
          {(canFetchExtras || fetchingExtras) && (
            <div className="mt-3 grid justify-items-start gap-2 px-3 text-sm">
              <button type="button" onClick={fetchMore} aria-disabled={fetchingExtras}
                className="inline-flex items-center gap-2 rounded-md border border-line px-3 py-2 hover:bg-surface aria-disabled:cursor-wait">
                {fetchingExtras && <LoaderCircle aria-hidden="true" className="size-4 motion-safe:animate-spin" />}
                {fetchingExtras ? "Fetching more…" : "Fetch more"}
              </button>
              {extrasFetchError && <p role="alert">Could not fetch extras. Try again.</p>}
              <LoadingStatus>{fetchingExtras ? "Fetching Full-Stack extras…" : ""}</LoadingStatus>
              {noEligibleExtras && !fetchingExtras && <p role="status" className="text-muted">No eligible Full-Stack extras right now.</p>}
            </div>
          )}
        </>
      )}
    </TimelineDay>
  );
}

function TaskCheckbox({ entry, done, saving, disabled, onToggle }) {
  const { task, required, slot } = entry;
  return (
    <label className="flex min-w-0 cursor-pointer items-start gap-3 px-3 py-1">
      <SavingCheckbox
        label={`Completed: ${task.title}`}
        checked={done}
        saving={saving}
        disabled={disabled}
        onChange={(next) => onToggle(entry, next)}
      />
      <span className="min-w-0">
        {!required && slot !== "extras" && <span className="block text-xs text-muted">Extra</span>}
        <span className={done ? "wrap-anywhere text-muted line-through" : "wrap-anywhere"}>
          {task.title}
        </span>
      </span>
    </label>
  );
}

function TaskGroups({ tasks, completed, saving, onToggle }) {
  const groups = new Map();
  for (const entry of tasks) {
    if (!groups.has(entry.slot)) groups.set(entry.slot, []);
    groups.get(entry.slot).push(entry);
  }

  return (
    <div className="grid gap-4">
      {[...groups].map(([slot, entries]) => {
        return (
          <section key={slot}>
            <h2 className="px-3 text-xs text-muted">
              {slotNames[slot] ?? slot}
            </h2>
            <ul className="grid list-none">
              {entries.map((entry) => {
                const key = completionKey(entry);
                return (
                  <li key={entry.task.id}>
                    <TaskCheckbox entry={entry} done={completed.has(key)} saving={saving.has(key)} onToggle={onToggle} />
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
