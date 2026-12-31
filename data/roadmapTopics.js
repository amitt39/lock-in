import guides from "./learningGuides.json" with { type: "json" };
import { studyTopicsById } from "./syllabus.js";
import { techNewsTopic } from "./tech-news-topic.js";

export function findRoadmapTopic(id) {
  return studyTopicsById.get(id) ?? (Object.hasOwn(guides, id) ? guides[id] : undefined);
}

export async function historicalTopicTitle(id) {
  const active = findRoadmapTopic(id);
  if (active) return active.title;
  const { findLegacyTopic } = await import("./legacyRoadmapTopics.js");
  return findLegacyTopic(id)?.title;
}

export async function resolveRoadmapTasks(entries) {
  const resolved = await Promise.all(entries.map(async (entry) => {
    const task = entry?.task;
    const id = task?.topicId ?? task?.id;
    if (id === techNewsTopic.id || typeof task?.id !== "string") return null;
    const title = task.title || await historicalTopicTitle(id) || id;
    return { ...entry, task: { ...task, title } };
  }));
  return resolved.filter(Boolean);
}
