import { useEffect, useRef, useState } from "react";
import { ArrowDown } from "lucide-react";
import { loadStudyToday } from "../learning/dsaConceptsToday";
import { localPlanDate } from "../learning/dailyPlanStore";
import { completionKey, setTodayCompletion } from "../learning/todayChecklistStore";
import { supabase } from "../supabase";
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
};

export default function Today({ userId }) {
  const [date, setDate] = useState(localPlanDate);
  const timelineRef = useRef(null);
  const todayRef = useRef(null);
  const todayHeadingRef = useRef(null);
  const [showJump, setShowJump] = useState(false);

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
      if (document.visibilityState === "visible") setDate(localPlanDate());
    }
    window.addEventListener("focus", refreshDate);
    document.addEventListener("visibilitychange", refreshDate);
    return () => {
      window.removeEventListener("focus", refreshDate);
      document.removeEventListener("visibilitychange", refreshDate);
    };
  }, []);

  return (
    <>
      <main
        id="today-timeline"
        ref={timelineRef}
        className={`${styles.timeline} relative col-start-1 row-start-1 row-end-3 min-h-0 overflow-y-auto px-1 pb-4 [overflow-anchor:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden`}
      >
        <DailyChecklist
          key={date}
          userId={userId}
          date={date}
          timelineRef={timelineRef}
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

function DailyChecklist({ userId, date, timelineRef, todayRef, todayHeadingRef }) {
  const [checklist, setChecklist] = useState(undefined);
  const [loadError, setLoadError] = useState(false);
  const [dsaStatus, setDsaStatus] = useState(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [saveError, setSaveError] = useState("");
  const [saving, setSaving] = useState(new Set());
  const pending = useRef(new Set());

  useEffect(() => {
    let active = true;
    loadStudyToday(supabase, { userId, date }).then(
      (result) => {
        if (!active) return;
        setChecklist(result.checklist);
        setDsaStatus(result.dsaUnavailable ? "unavailable" : result.dsaComplete ? "complete" : null);
      },
      () => { if (active) setLoadError(true); },
    );
    return () => { active = false; };
  }, [userId, date, loadAttempt]);

  async function toggle(entry, done) {
    const key = completionKey(entry);
    if (pending.current.has(key)) return;
    pending.current.add(key);
    setSaving(new Set(pending.current));
    setSaveError("");

    try {
      await setTodayCompletion(supabase, { userId, date, entry, done });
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
    setDsaStatus(null);
    setLoadAttempt((attempt) => attempt + 1);
  }

  return (
    <>
      <TodayHistory
        userId={userId}
        date={date}
        slotNames={slotNames}
        timelineRef={timelineRef}
        todayRef={todayRef}
      />
      <TimelineDay date={date} label="Today" sectionRef={todayRef} headingRef={todayHeadingRef} className="min-h-[calc(100%-1.5rem)]">
        {loadError ? (
          <div className="flex items-center gap-3 py-3 text-sm">
            <p role="alert">Could not load today's checklist.</p>
            <button type="button" className="underline" onClick={retryLoad}>Retry</button>
          </div>
        ) : checklist === undefined ? (
          <div role="status" className="grid gap-2">
            <span className="sr-only">Loading today's checklist…</span>
            <div aria-hidden="true" className="h-16 rounded-lg bg-surface-raised motion-safe:animate-pulse" />
          </div>
        ) : checklist === null ? (
          <p className="py-3 text-sm text-muted">No roadmap tasks are left to assign today.</p>
        ) : (
          <>
            {saveError && <p role="alert" className="mb-3 text-sm">{saveError}</p>}
            <TaskGroups
              tasks={checklist.plan.tasks}
              completed={checklist.completed}
              saving={saving}
              onToggle={toggle}
            />
          </>
        )}
        {dsaStatus && (
          <section className="mt-4 px-3">
            <h2 className="text-xs text-muted">DSA</h2>
            {dsaStatus === "unavailable" ? (
              <div className="flex items-center gap-3 py-1 text-sm">
                <p role="alert">Could not load today’s DSA concept.</p>
                <button type="button" className="underline" onClick={retryLoad}>Retry</button>
              </div>
            ) : <p className="py-1 text-sm text-muted">You’ve completed the programming basics and arrays track.</p>}
          </section>
        )}
        <TechNews userId={userId} date={date} />
      </TimelineDay>
    </>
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
                const { task, required } = entry;
                const key = completionKey(entry);
                const done = completed.has(key);
                return (
                  <li key={task.id}>
                    <label className="flex cursor-pointer items-start gap-3 px-3 py-1">
                      <SavingCheckbox
                        label={`Completed: ${task.title}`}
                        checked={done}
                        saving={saving.has(key)}
                        onChange={(next) => onToggle(entry, next)}
                      />
                      <span className="min-w-0">
                        {!required && <span className="block text-xs text-muted">Extra</span>}
                        <span className={done ? "wrap-anywhere text-muted line-through" : "wrap-anywhere"}>
                          {task.title}
                        </span>
                      </span>
                    </label>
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
