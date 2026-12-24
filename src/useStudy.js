import { useCallback, useEffect, useMemo, useState } from "react";
import { localDay, roadmap } from "../data/topics";
import { forecast, setMinutes, toggleTimer } from "../data/scheduler";

const PROGRESS_KEY = "lock-in:completed";
const REVIEWS_KEY = "lock-in:assigned-reviews";
const STUDY_KEY = "lock-in:study";

function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

function loadStudy() {
  // Previously checked items have no study date. Do not charge them to today.
  const ids = read(PROGRESS_KEY);
  const reviews = read(REVIEWS_KEY);
  const saved = read(STUDY_KEY);
  const study = {
    completed: new Set(Array.isArray(ids) ? ids : []),
    assignedReviews: new Set(Array.isArray(reviews) ? reviews : []),
    completedOn: saved?.completedOn ?? {},
    logs: saved?.logs ?? {},
    timer: saved?.timer ?? null,
    baseline: saved?.baseline,
  };
  if (!study.baseline) {
    const day = localDay();
    const { finish, jobFinish } = forecast(study.completed, study, day);
    study.baseline = { day, finish, jobFinish };
  }
  return study;
}

function useLocalDay() {
  const [day, setDay] = useState(() => localDay());
  useEffect(() => {
    let timer;
    function refresh() {
      clearTimeout(timer);
      const now = new Date();
      setDay(localDay(now));
      const midnight = new Date(now).setHours(24, 0, 0, 0);
      timer = setTimeout(refresh, midnight - now.getTime());
    }
    refresh();
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  return day;
}

export default function useStudy() {
  const day = useLocalDay();
  const [study, setStudy] = useState(loadStudy);
  const [saveFailed, setSaveFailed] = useState(false);
  const { completed, assignedReviews, completedOn } = study;
  const plan = useMemo(
    () => roadmap(completed, assignedReviews, completedOn, day),
    [completed, assignedReviews, completedOn, day],
  );
  const { reviewId } = plan;

  useEffect(() => {
    const { completed, assignedReviews, ...activity } = study;
    const issued = new Set(assignedReviews);
    if (reviewId) issued.add(reviewId);
    try {
      localStorage.setItem(REVIEWS_KEY, JSON.stringify([...issued]));
      localStorage.setItem(PROGRESS_KEY, JSON.stringify([...completed]));
      localStorage.setItem(STUDY_KEY, JSON.stringify(activity));
    } catch {
      // Only a failed write to external storage needs an extra render.
      // oxlint-disable-next-line react/set-state-in-effect
      setSaveFailed(true);
    }
  }, [study, reviewId]);

  const toggleCompleted = useCallback(
    (id) => {
      setSaveFailed(false);
      const date = localDay();
      setStudy((prev) => {
        const completed = new Set(prev.completed);
        const completedOn = { ...prev.completedOn };
        if (completed.delete(id)) {
          delete completedOn[id];
        } else {
          completed.add(id);
          completedOn[id] = date;
        }
        const assignedReviews = new Set(prev.assignedReviews);
        if (reviewId) assignedReviews.add(reviewId);
        return { ...prev, completed, completedOn, assignedReviews };
      });
    },
    [reviewId],
  );

  const onTimer = useCallback((track) => {
    setSaveFailed(false);
    const now = Date.now();
    setStudy((prev) => toggleTimer(prev, track, now));
  }, []);

  const onMinutes = useCallback((track, minutes) => {
    setSaveFailed(false);
    const now = Date.now();
    setStudy((prev) => setMinutes(prev, track, minutes, now));
  }, []);

  return { study, plan, day, saveFailed, toggleCompleted, onTimer, onMinutes };
}
