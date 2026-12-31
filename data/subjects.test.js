import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import subjects from "./subjects.js";
import { findLegacyTopic } from "./legacyRoadmapTopics.js";
import { resolveRoadmapTasks } from "./roadmapTopics.js";
import { jobProof, shippingBuildId, studyTopics, syllabusContext } from "./syllabus.js";
import { techNewsTopic } from "./tech-news-topic.js";

test("the app preserves the source syllabus sections, module order and every listed item", async () => {
  const source = await readFile(new URL("../first-job-topics-v2 (1).md", import.meta.url), "utf8");
  const sections = [...source.matchAll(/^## (.+)$/gm)].map(([, title]) => title.split(" (")[0]);
  assert.deepEqual([...subjects.map(({ title }) => title), "Goals checklist"], sections);
  assert.deepEqual(
    [...subjects.flatMap(({ topics }) => topics.map(({ title }) => title)), "Job proof"],
    [...source.matchAll(/^### \d+\. (.+)$/gm)].map(([, title]) => title.replace(" (daily, alongside everything)", "")),
  );
  assert.deepEqual(
    [...studyTopics, ...jobProof].map(({ title }) => title),
    [...source.matchAll(/^- (.+)$/gm)].map(([, title]) => title.replace(/^\[ \] /, "").replaceAll("**", "").replaceAll("`", "")),
  );
  assert.match(source, new RegExp(syllabusContext.target.slice(1, -1)));
  assert.ok(source.includes(syllabusContext.doneWhen));
});

test("each Build ends its module, explicitly requires every module topic, and keeps dependencies in order", () => {
  const positions = new Map(studyTopics.map(({ id }, index) => [id, index]));
  assert.equal(positions.size, studyTopics.length);
  const fullStack = subjects[0].topics.filter(({ id }) => id !== "dsa");
  assert.equal(fullStack.length, 8);
  for (const { topics } of fullStack) {
    const build = topics.at(-1);
    assert.equal(build.build, true);
    const lessons = topics.slice(0, -1);
    assert.ok(lessons.every((topic) => !topic.build && build.prerequisites.includes(topic.id)));
  }
  for (const [index, topic] of studyTopics.entries()) {
    const prerequisitePositions = topic.prerequisites.map((id) => positions.get(id));
    assert.ok(prerequisitePositions.every((position) => position < index));
    assert.deepEqual(prerequisitePositions, prerequisitePositions.toSorted((a, b) => a - b));
    assert.ok(topic.guideIds.every((id) => findLegacyTopic(id)?.learning));
    if (topic.later) assert.ok(topic.prerequisites.includes(shippingBuildId));
  }
  assert.equal(studyTopics.filter(({ id }) => findLegacyTopic(id)).length, 1);
  assert.ok(findLegacyTopic(studyTopics.find(({ title }) => title === "Big O").id));
});

test("the SQL selector catalog exactly matches the active study catalog", async () => {
  const migration = await readFile(new URL(
    "../supabase/migrations/20261226000017_first_job_syllabus.sql", import.meta.url,
  ), "utf8");
  assert.deepEqual(
    JSON.parse(migration.split("$syllabus$")[1]),
    studyTopics.map(({ id, title, track, prerequisites }) => ({ topic_id: id, title, track, prerequisites })),
  );
});

test("historical news is rendered separately from checklist topics", async () => {
  assert.deepEqual(await resolveRoadmapTasks([{ slot: "tech-news", task: { id: techNewsTopic.id } }]), []);
});
