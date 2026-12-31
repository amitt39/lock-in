import { historicalTopicTitle } from "../../data/roadmapTopics.js";
import { localPlanDate } from "./dailyPlanStore.js";
import { completionKey } from "./todayChecklistStore.js";

export function requiredChecklistComplete(checklist, newsStatus) {
  if (!checklist) return false;
  const required = checklist.plan.tasks.filter(({ required }) => required !== false);
  const newsComplete = checklist.plan.news_omitted || newsStatus === "absent" || newsStatus === "read";
  return newsComplete && required.every((entry) => checklist.completed.has(completionKey(entry)));
}

export function trackExtrasComplete(extras) {
  return extras?.every(({ completed }) => completed) ?? false;
}

function resolveExtras(rows) {
  return Promise.all(rows.map(async ({ assignment_id, plan_date, topic_id, batch_start, completed_at, completed_on, track }) => {
    const title = await historicalTopicTitle(topic_id) ?? topic_id;
    return {
      assignmentId: assignment_id,
      date: plan_date,
      batchStart: batch_start,
      track,
      entry: { slot: "extras", task: { id: topic_id, topicId: topic_id, title }, required: false },
      completed: Boolean(completed_at),
      completedOn: completed_on,
    };
  }));
}

export async function readDailyExtras(client, dates) {
  if (dates.length === 0) return [];
  const { data, error } = await client.rpc("read_daily_extras", { p_dates: dates });
  if (error) throw error;
  return resolveExtras(data);
}

// null tells Today to reopen the current day. An empty array is a successful return.
export async function returnDailyExtra(client, { date, assignmentId }, today = localPlanDate) {
  if (date !== today()) return null;
  const { data, error } = await client.rpc("return_daily_extra", {
    p_plan_date: date,
    p_assignment_id: assignmentId,
  });
  if (error?.code === "22023" && date !== today()) return null;
  if (error) throw error;
  return resolveExtras(data);
}

export async function fetchDailyExtras(client, { date, track, count, timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone }) {
  const { error } = await client.rpc("fetch_daily_extras", {
    p_plan_date: date,
    p_expected_count: count,
    p_track: track,
    p_time_zone: timeZone,
  });
  if (error) throw error;
  return readDailyExtras(client, [date]);
}
