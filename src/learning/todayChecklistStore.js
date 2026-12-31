import { techNewsTopic } from "../../data/tech-news-topic.js";
import { findRoadmapTopic, resolveRoadmapTasks } from "../../data/roadmapTopics.js";
import { readDailyPlan } from "./dailyPlanStore.js";
import { setTopicCompletion } from "./topicCompletionStore.js";

function checklistKey(slot, taskId) {
  return JSON.stringify([slot, taskId]);
}

function topicKey(topicId) {
  return JSON.stringify(["topic", topicId]);
}

export function completionKey({ slot, task }) {
  return task.topicId ? topicKey(task.topicId) : checklistKey(slot, task.id);
}

export async function loadTodayChecklist(client, { userId, date, savedPlan }) {
  const saved = savedPlan ?? await readDailyPlan(client, userId, date);
  if (!saved) return null;
  const plan = { ...saved, tasks: await resolveRoadmapTasks(saved.tasks) };

  const topicIds = [...new Set(plan.tasks.map(({ task }) => task.topicId).filter(Boolean))];
  const hasChecklistTasks = plan.tasks.some(({ task }) => !task.topicId);
  const [topicResult, checklistResult] = await Promise.all([
    topicIds.length
      ? client.from("topic_completions").select("topic_id").eq("user_id", userId).in("topic_id", topicIds)
      : { data: [] },
    hasChecklistTasks
      ? client.from("daily_task_completions").select("slot,task_id").eq("user_id", userId).eq("plan_date", date)
      : { data: [] },
  ]);

  if (topicResult.error) throw topicResult.error;
  if (checklistResult.error) throw checklistResult.error;

  return {
    plan,
    completed: new Set([
      ...topicResult.data.map((row) => topicKey(row.topic_id)),
      ...checklistResult.data.map((row) => checklistKey(row.slot, row.task_id)),
    ]),
  };
}

export async function setTodayCompletion(client, { userId, date, entry, done }) {
  const { slot, task } = entry;
  const topic = findRoadmapTopic(task.topicId ?? task.id);
  if ((task.topicId ?? task.id) === techNewsTopic.id || typeof task.id !== "string" || (!topic && !task.title)) {
    throw new TypeError("The checklist task must reference a trackable roadmap topic.");
  }

  if (task.topicId) {
    await setTopicCompletion(client, { userId, topicId: task.topicId, done });
    return;
  }

  const table = client.from("daily_task_completions");
  const { error } = await (done
    ? table.upsert(
        { user_id: userId, plan_date: date, slot, task_id: task.id },
        { onConflict: "user_id,plan_date,slot,task_id", ignoreDuplicates: true },
      )
    : table.delete().eq("user_id", userId).eq("plan_date", date).eq("slot", slot).eq("task_id", task.id));

  if (error) throw error;
}
