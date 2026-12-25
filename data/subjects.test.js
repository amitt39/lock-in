import assert from "node:assert/strict";
import test from "node:test";
import subjects from "./subjects.js";
import { findRoadmapTopic, resolveRoadmapTasks } from "./roadmapTopics.js";
import { techNewsTopic } from "./tech-news-topic.js";

test("all eight subjects contain uniquely identified learning topics", () => {
  assert.equal(subjects.length, 8);
  const ids = new Set();
  function visit(node) {
    assert.ok(node.id && !ids.has(node.id), node.id);
    ids.add(node.id);
    node.topics?.forEach(visit);
  }
  for (const subject of subjects) {
    assert.ok(subject.topics?.length, subject.id);
    visit(subject);
  }
  const projects = subjects.find((s) => s.id === "projects-interview-preparation");
  for (const module of projects.topics) {
    assert.ok(module.topics?.length, module.id);
  }
});

test("AI Concepts is a separate subject with individually trackable concepts", () => {
  const index = subjects.findIndex(({ id }) => id === "ai-concepts");
  assert.ok(index >= 0);
  assert.equal(subjects[index + 1]?.id, "ai-engineering");

  const modules = subjects[index].topics;
  assert.equal(modules[0]?.id, "ai-concepts-origins");
  for (const module of modules) {
    assert.ok(module.topics.length > 0, module.id);
    for (const topic of module.topics) {
      assert.ok(topic.id.startsWith(`${module.id}-`), topic.id);
      assert.equal(topic.type, "concept");
      assert.ok(["P0", "P1", "P2"].includes(topic.priority), topic.id);
      assert.equal(topic.topics.length, 0);
    }
  }
});

test("Tech news is a predefined recurring roadmap item", () => {
  const projects = subjects.find(({ id }) => id === "projects-interview-preparation");
  const module = projects.topics.find(({ id }) => id === "prep-personal-branding-and-networking");
  assert.ok(module.topics.includes(techNewsTopic));
  assert.equal(findRoadmapTopic(techNewsTopic.id), techNewsTopic);
  assert.equal(techNewsTopic.recurrence, "daily");
  assert.deepEqual(resolveRoadmapTasks([{ slot: "tech-news", task: { id: techNewsTopic.id } }]), []);
});
