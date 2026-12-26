import { findRoadmapTopic } from "../../data/roadmapTopics.js";
import { completionKey } from "./todayChecklistStore.js";

export function requiredChecklistComplete(checklist, newsStatus) {
  if (!checklist) return false;
  const required = checklist.plan.tasks.filter(({ required }) => required !== false);
  const hasNews = !checklist.plan.news_omitted && newsStatus !== "absent";
  return (required.length > 0 || hasNews) && (!hasNews || newsStatus === "read") &&
    required.every((entry) => checklist.completed.has(completionKey(entry)));
}

export function latestExtrasComplete(extras) {
  if (!extras) return false;
  const latest = extras.at(-1)?.batchStart;
  return extras.every(({ batchStart, completed }) => batchStart !== latest || completed);
}

function resolveExtras(rows) {
  return rows.flatMap(({ plan_date, topic_id, batch_start, completed_at, completed_on }) => {
    const topic = findRoadmapTopic(topic_id);
    if (!topic || topic.recurrence === "daily") return [];
    return [{
      date: plan_date,
      batchStart: batch_start,
      entry: { slot: "extras", task: { id: topic_id, topicId: topic_id, title: topic.title }, required: false },
      completed: Boolean(completed_at),
      completedOn: completed_on,
    }];
  });
}

export async function readDailyFullStackExtras(client, dates) {
  if (dates.length === 0) return [];
  const { data, error } = await client.rpc("read_daily_full_stack_extras", { p_dates: dates });
  if (error) throw error;
  return resolveExtras(data);
}

export async function fetchDailyFullStackExtras(client, { date, count, timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone }) {
  const { error } = await client.rpc("fetch_daily_full_stack_extras", {
    p_plan_date: date,
    p_expected_count: count,
    p_time_zone: timeZone,
  });
  if (error) throw error;
  return readDailyFullStackExtras(client, [date]);
}
