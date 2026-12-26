import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowDown } from "lucide-react";
import { localPlanDate } from "../learning/dailyPlanStore";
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
  const pending = useRef(new Set());

  useEffect(() => {
    let active = true;
    openTodayChecklist(supabase, { userId, date }).then(
      (saved) => { if (active) setChecklist(saved); },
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
      {!loadError && checklist !== undefined && !checklist?.plan.news_omitted && (
        <TechNews userId={userId} date={date} />
      )}
    </TimelineDay>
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
