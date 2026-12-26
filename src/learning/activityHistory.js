import aiConcepts from "../../data/ai-concepts.json" with { type: "json" };
import { resolveRoadmapTasks } from "../../data/roadmapTopics.js";
import { techNewsTopic } from "../../data/tech-news-topic.js";
import { readDailyFullStackExtras } from "./dailyFullStackExtras.js";
import { localPlanDate } from "./dailyPlanStore.js";

const daysPerPage = 10;

export function historyDateOffset(date, days) {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

export function historyWithSamples(savedDays, today) {
  if (savedDays.length >= daysPerPage) return savedDays;

  const days = new Map(savedDays.map((day) => [day.date, day]));
  const topics = aiConcepts.topics.flatMap(({ topics }) => topics).slice(0, daysPerPage);
  for (let offset = 1; offset <= topics.length && days.size < daysPerPage; offset++) {
    const date = historyDateOffset(today, -offset);
    if (days.has(date)) continue;
    const { id, title } = topics[topics.length - offset];
    days.set(date, {
      date,
      sample: true,
      items: [{
        id,
        title,
        slot: "ai-lesson",
        status: offset % 4 === 3 ? "Unfinished" : "Completed",
      }],
    });
  }

  return [...days.values()].sort((a, b) => b.date.localeCompare(a.date));
}

function completedBy(timestamp, date) {
  return Boolean(timestamp && localPlanDate(new Date(timestamp)) <= date);
}

export async function loadActivityHistory(client, { userId, before }) {
  const [plansResult, newsResult] = await Promise.all([
    client.from("daily_plans").select("plan_date,tasks,news_omitted").eq("user_id", userId)
      .lt("plan_date", before).order("plan_date", { ascending: false }).limit(daysPerPage + 1),
    client.from("daily_tech_news").select("news_date,story_id,story,is_read").eq("user_id", userId)
      .lt("news_date", before).order("news_date", { ascending: false }).limit(daysPerPage + 1),
  ]);
  if (plansResult.error) throw plansResult.error;
  if (newsResult.error) throw newsResult.error;

  const plans = new Map(plansResult.data.map(({ plan_date, tasks, news_omitted }) => [plan_date, {
    tasks: resolveRoadmapTasks(tasks),
    newsOmitted: news_omitted,
    empty: tasks.length === 0 && news_omitted,
  }]));
  const news = new Map(newsResult.data.filter(({ news_date }) => !plans.get(news_date)?.newsOmitted)
    .map((row) => [row.news_date, row]));
  const dates = [...new Set([...plans.keys(), ...news.keys()])].sort().reverse();
  const pageDates = dates.slice(0, daysPerPage);
  const entries = pageDates.flatMap((date) => plans.get(date)?.tasks ?? []);
  const topicIds = [...new Set(entries.map(({ task }) => task.topicId).filter(Boolean))];

  const [topicsResult, tasksResult, extras] = await Promise.all([
    topicIds.length
      ? client.from("topic_completions").select("topic_id,completed_at").eq("user_id", userId).in("topic_id", topicIds)
      : { data: [] },
    entries.some(({ task }) => !task.topicId)
      ? client.from("daily_task_completions").select("plan_date,slot,task_id,completed_at")
          .eq("user_id", userId).in("plan_date", pageDates)
      : { data: [] },
    readDailyFullStackExtras(client, pageDates),
  ]);
  if (topicsResult.error) throw topicsResult.error;
  if (tasksResult.error) throw tasksResult.error;

  const topicTimes = new Map(topicsResult.data.map(({ topic_id, completed_at }) => [topic_id, completed_at]));
  const taskTimes = new Map(tasksResult.data.map(({ plan_date, slot, task_id, completed_at }) =>
    [JSON.stringify([plan_date, slot, task_id]), completed_at],
  ));

  const days = pageDates.flatMap((date) => {
    const plan = plans.get(date);
    const items = (plan?.tasks ?? []).flatMap(({ slot, task, required }) => {
      const timestamp = task.topicId
        ? topicTimes.get(task.topicId)
        : taskTimes.get(JSON.stringify([date, slot, task.id]));
      if (required === false && (!timestamp || localPlanDate(new Date(timestamp)) !== date)) return [];
      return [{
        id: JSON.stringify([slot, task.id]),
        slot,
        title: task.title,
        extra: required === false,
        status: completedBy(timestamp, date) ? "Completed" : "Unfinished",
      }];
    });

    const story = news.get(date);
    if (story) {
      items.push({
        id: techNewsTopic.id,
        slot: "tech-news",
        title: story.story.title || techNewsTopic.title,
        extra: false,
        status: story.is_read ? "Read" : "Unread",
      });
    }

    for (const { entry, date: assignedDate, completedOn } of extras) {
      if (assignedDate !== date || completedOn !== date) continue;
      items.push({ id: entry.task.id, slot: "extras", title: entry.task.title, status: "Completed" });
    }

    return items.length || plan?.empty ? [{ date, items }] : [];
  });

  return { days, nextBefore: dates.length > daysPerPage ? pageDates.at(-1) : null };
}
