import aiConcepts from "../../data/ai-concepts.json" with { type: "json" };
import { loadTodayChecklist } from "./todayChecklistStore.js";

const orderedTopics = aiConcepts.topics.flatMap((module) =>
  module.topics.map(({ id, title }) => ({ id, topicId: id, title, moduleTitle: module.title })),
);
const topicIds = orderedTopics.map(({ id }) => id);

export function loadAiConceptsToday(client, { userId, date }) {
  return loadTodayChecklist(client, {
    userId,
    date,
    async buildChecklist() {
      const { data, error } = await client
        .from("topic_completions")
        .select("topic_id")
        .eq("user_id", userId)
        .in("topic_id", topicIds);

      if (error) throw error;
      const completed = new Set(data.map(({ topic_id }) => topic_id));
      const task = orderedTopics.find(({ id }) => !completed.has(id));
      return task ? [{ slot: "ai-lesson", task, required: true }] : null;
    },
  });
}
