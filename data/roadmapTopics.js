import subjects from "./subjects.js";

let leafTopics;

function indexLeaves(nodes, index) {
  for (const node of nodes) {
    if (node.topics?.length) indexLeaves(node.topics, index);
    else index.set(node.id, node);
  }
}

export function findRoadmapTopic(id) {
  if (!leafTopics) {
    leafTopics = new Map();
    indexLeaves(subjects, leafTopics);
  }
  return leafTopics.get(id);
}

export function resolveRoadmapTasks(entries) {
  return entries.flatMap((entry) => {
    const task = entry?.task;
    const topic = findRoadmapTopic(task?.topicId ?? task?.id);
    if (!topic || topic.recurrence === "daily") return [];
    return [{ ...entry, task: { ...task, title: topic.title } }];
  });
}
