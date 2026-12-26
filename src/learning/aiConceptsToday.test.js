import assert from "node:assert/strict";
import test from "node:test";
import aiConcepts from "../../data/ai-concepts.json" with { type: "json" };
import { aiConceptTopicIds, selectAiConcept } from "./aiConceptsToday.js";

test("the AI selector reads the curriculum in module and topic order", () => {
  const topics = aiConcepts.topics.flatMap(({ topics }) => topics);
  const ids = topics.map(({ id }) => id);
  assert.deepEqual(aiConceptTopicIds, ids);

  const first = selectAiConcept(new Set());
  assert.equal(first.topicId, ids[0]);
  assert.equal(first.title, topics[0].title);
  assert.equal(first.moduleTitle, aiConcepts.topics[0].title);
});

test("the AI selector reuses existing checkmarks and sees an undone topic again", () => {
  const [first, second, third] = aiConceptTopicIds;
  const completed = new Set([first, third]);
  assert.equal(selectAiConcept(completed).topicId, second);
  completed.delete(first);
  assert.equal(selectAiConcept(completed).topicId, first);
  assert.equal(selectAiConcept(new Set(aiConceptTopicIds)), undefined);
});
