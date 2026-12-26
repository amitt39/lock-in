import aiConcepts from "../../data/ai-concepts.json" with { type: "json" };

const orderedTopics = aiConcepts.topics.flatMap((module) =>
  module.topics.map(({ id, title }) => ({ id, topicId: id, title, moduleTitle: module.title })),
);
export const aiConceptTopicIds = orderedTopics.map(({ id }) => id);

export function selectAiConcept(completed) {
  return orderedTopics.find(({ id }) => !completed.has(id));
}
