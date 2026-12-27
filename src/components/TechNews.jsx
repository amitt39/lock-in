import { techNewsTopic } from "../../data/tech-news-topic";
import { useEffect, useRef, useState } from "react";
import { localPlanDate } from "../learning/dailyPlanStore";
import { readDailyTechNews, setTechNewsRead } from "../learning/dailyTechNews";
import { techStoryUrl } from "../learning/techNewsFeed";
import { supabase } from "../supabase";
import { LoadingStatus, Skeleton } from "./LoadingSkeleton";
import SavingCheckbox from "./SavingCheckbox";

export default function TechNews({ userId, date, onStatusChange, onDayChanged }) {
  const [news, setNews] = useState(undefined);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [saveError, setSaveError] = useState(false);
  const [saving, setSaving] = useState(false);
  const pending = useRef(false);

  useEffect(() => {
    let active = true;
    readDailyTechNews(supabase, { userId, date }).then(
      (result) => {
        if (!active) return;
        setNews(result);
        onStatusChange(result ? (result.is_read ? "read" : "unread") : "absent");
      },
      () => { if (active) setLoadError(true); },
    );
    return () => { active = false; };
  }, [userId, date, attempt, onStatusChange]);

  async function toggle(read) {
    if (date !== localPlanDate()) return onDayChanged();
    if (pending.current) return;
    pending.current = true;
    setSaving(true);
    setSaveError(false);
    try {
      const savedRead = await setTechNewsRead(supabase, { userId, date, read });
      setNews((previous) => ({ ...previous, is_read: savedRead }));
      onStatusChange(savedRead ? "read" : "unread");
    } catch {
      setSaveError(true);
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  function retry() {
    setLoadError(false);
    setAttempt((value) => value + 1);
  }

  const sourceUrl = techStoryUrl(news?.story.url);

  return (
    <section className="mt-4" aria-labelledby={techNewsTopic.id}>
      <h2 id={techNewsTopic.id} className="px-3 text-xs text-muted">{techNewsTopic.title}</h2>
      <LoadingStatus>{news === undefined && !loadError ? "Loading tech news…" : ""}</LoadingStatus>
      {loadError ? (
        <div className="flex items-center gap-3 px-3 py-1 text-sm text-muted">
          <p role="alert">Could not load tech news.</p>
          <button type="button" onClick={retry} className="underline">Retry</button>
        </div>
      ) : news === undefined ? (
        <div aria-hidden="true" className="flex items-start gap-3 px-3 py-1">
          <Skeleton className="mt-1 size-4 shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="flex h-6 items-center">
              <Skeleton className="h-3.5 w-4/5" />
            </div>
            <div className="mt-1 flex h-5 items-center">
              <Skeleton className="h-3 w-3/5" />
            </div>
            <div className="flex h-6 items-center">
              <Skeleton className="h-3 w-28 max-w-full" />
            </div>
          </div>
        </div>
      ) : news === null ? (
        <p className="px-3 py-1 text-sm text-muted">No new story is available today.</p>
      ) : (
        <div className="flex items-start gap-3 px-3 py-1">
          <SavingCheckbox
            label={`Read: ${news.story.title}`}
            checked={news.is_read}
            saving={saving}
            onChange={toggle}
          />
          <div className="min-w-0 wrap-anywhere">
            <p className={news.is_read ? "text-muted line-through" : ""}>{news.story.title}</p>
            {news.story.summary && <p className="mt-1 text-sm text-muted">{news.story.summary}</p>}
            <p className="mt-1 text-sm text-muted">{news.story.relevance}</p>
            {sourceUrl && (
              <a href={sourceUrl} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-sm underline">
                Read the story{news.story.source ? ` · ${news.story.source}` : ""}
              </a>
            )}
            {saveError && <p role="alert" className="mt-1 text-sm">Could not save. Please try again.</p>}
          </div>
        </div>
      )}
    </section>
  );
}
