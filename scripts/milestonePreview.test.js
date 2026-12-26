import assert from "node:assert/strict";
import test from "node:test";
import path from "../data/full-stack-learning-path.json" with { type: "json" };
import dsa from "../data/dsa-practice-roadmap.json" with { type: "json" };
import { aiConceptTopicIds } from "../src/learning/aiConceptsToday.js";
import { milestoneFixtures, validateMilestones } from "./milestones.js";
import { previewFetchMore, previewToday, sampleNews, simulateCompletedDay } from "./milestonePreview.js";

const pending = milestoneFixtures();
const approved = milestoneFixtures(true);
const contact = pending[0].steps.map(({ topicId }) => topicId);
const browser = pending[1].steps.map(({ topicId }) => topicId);
const [architecture, http, lifecycle, devTools, analyze] = browser;
const exercise = contact.at(-1);
const through = (n) => new Set(contact.slice(0, n));

test("the fixtures use the nine approved steps and the five existing browser request IDs", () => {
  validateMilestones(pending);
  assert.deepEqual(pending[0].steps, path.units[0].steps.slice(0, 9));
  assert.equal(exercise, "fullstack-html-exercise-build-a-contact-form-with-native-validation");
  assert.deepEqual(browser, [
    "fullstack-internet-and-web-fundamentals-concept-client-server-architecture",
    "fullstack-internet-and-web-fundamentals-concept-http-and-https-fundamentals",
    "fullstack-internet-and-web-fundamentals-concept-request-response-lifecycle",
    "fullstack-internet-and-web-fundamentals-concept-browser-developer-tools",
    "fullstack-internet-and-web-fundamentals-exercise-analyze-a-network-request",
  ]);
  assert.equal(path.units[0].steps[9].topicId, "fullstack-html-concept-semantic-html");
});

test("Today follows every unfinished contact step even with successor approval or an early exercise check", () => {
  for (const [i, id] of contact.entries()) {
    const { tasks } = previewToday({ milestones: approved, completed: through(i) });
    assert.equal(tasks[0].slot, "full-stack");
    assert.equal(tasks[0].task.id, id);
  }
  const completed = through(9);
  completed.delete(contact[5]);
  assert.equal(previewToday({ milestones: approved, completed }).tasks[0].task.id, contact[5]);
  assert.deepEqual(previewFetchMore(simulateCompletedDay(pending, through(2))).ids, [contact[3]]);
});

test("pending approval pauses only Full-Stack, preserving the other tracks and eligible news", async () => {
  const news = await sampleNews();
  const completed = through(9);
  const { status, tasks } = previewToday({ milestones: pending, completed, news });
  assert.equal(status, "paused");
  assert.deepEqual(tasks.map(({ slot }) => slot), ["dsa", "ai-lesson", "tech-news"]);
  assert.deepEqual(tasks.map(({ task }) => task.id), [dsa[0].topicIds[0], aiConceptTopicIds[0], news[0].id]);
  assert.deepEqual(previewFetchMore(simulateCompletedDay(pending, completed, news)), { status: "paused", ids: [] });

  completed.add(dsa[0].topicIds[0]).add(aiConceptTopicIds[0]);
  const noNews = previewToday({ milestones: pending, completed });
  assert.deepEqual(noNews.tasks.map(({ task }) => task.id), [dsa[0].topicIds[1], aiConceptTopicIds[1]]);
  const finished = new Set([...contact, ...dsa.flatMap(({ topicIds }) => topicIds), ...aiConceptTopicIds]);
  assert.deepEqual(previewToday({ milestones: pending, completed: finished }).tasks, []);
});

test("approval honors earlier checkmarks and stops after the network exercise", () => {
  const completed = through(9);
  for (const id of browser) {
    assert.equal(previewToday({ milestones: approved, completed }).tasks[0].task.id, id);
    completed.add(id);
  }
  assert.equal(previewToday({ milestones: approved, completed }).status, "complete");
  assert.deepEqual(previewFetchMore(simulateCompletedDay(approved, completed)).ids, []);
  const partial = new Set([...contact, architecture, devTools]);
  assert.equal(previewToday({ milestones: approved, completed: partial }).tasks[0].task.id, http);
  assert.deepEqual(previewFetchMore(simulateCompletedDay(approved, partial)).ids, [lifecycle]);
  assert.deepEqual(previewFetchMore(simulateCompletedDay(approved, through(9).add(architecture))).ids, [lifecycle, devTools]);
  assert.equal(previewToday({ milestones: approved, completed: partial.add(http).add(lifecycle) }).tasks[0].task.id, analyze);
});

test("a fetch ends at the form and a later fetch requires both its checkmark and approval", () => {
  const day = simulateCompletedDay(approved, through(7));
  assert.equal(day.tasks[0].task.id, contact[7]);
  const first = previewFetchMore(day);
  assert.deepEqual(first.ids, [exercise]);
  day.batches = [first.ids];
  assert.deepEqual(previewFetchMore(day), { status: "finish the current batch first", ids: [] });
  day.completed.add(exercise);
  assert.deepEqual(previewFetchMore({ ...day, milestones: pending }), { status: "paused", ids: [] });
  assert.deepEqual(previewFetchMore(day).ids, [architecture]);
  assert.equal(day.tasks[0].task.id, contact[7]);
  assert.equal(day.completed.has(architecture), false);
});

test("Fetch more needs a nonempty finished day, checks news and stops before blocked prerequisites", async () => {
  const day = simulateCompletedDay(approved, through(3), await sampleNews());
  assert.deepEqual(previewFetchMore({ ...day, tasks: [] }).ids, []);
  assert.deepEqual(previewFetchMore({ ...day, newsRead: false }).ids, []);
  assert.deepEqual(previewFetchMore({ ...day, completed: through(3) }).ids, []);
  assert.deepEqual(previewFetchMore(day).ids, contact.slice(4, 7));
  // An older unchecked assignment is skipped. Its dependent task is still blocked.
  day.completed.add(contact[5]).add(contact[6]);
  day.batches = [[contact[4]], [contact[5], contact[6]]];
  assert.deepEqual(previewFetchMore(day).ids, []);
});

test("a cross-milestone prerequisite must be declared, earlier and explicitly approved", () => {
  const milestones = milestoneFixtures(true);
  milestones[1].steps[0].prerequisites.push(exercise);
  validateMilestones(milestones);
  assert.equal(previewToday({ milestones, completed: through(9) }).tasks[0].task.id, architecture);
  milestones[1].predecessors = [];
  assert.throws(() => validateMilestones(milestones), /browser-request step 1 .*not an explicitly approved predecessor/);
  milestones[1].predecessors = ["contact-form"];
  milestones[0].approved = false;
  assert.throws(() => validateMilestones(milestones), /browser-request step 1 .*not an explicitly approved predecessor/);
});

test("the validator reports bad IDs and missing, duplicate and forward dependencies together", () => {
  const milestones = milestoneFixtures();
  const steps = milestones[0].steps;
  steps[0].topicId = "invented";
  steps[1].prerequisites = [contact[2]];
  steps[2].prerequisites = ["absent"];
  steps[4].prerequisites.push(contact[3]);
  delete steps[5].prerequisites;
  milestones[1].steps[0].topicId = contact[3];
  assert.throws(() => previewToday({ milestones, completed: new Set() }), (error) => {
    assert.match(error.message, /contact-form step 1 \(invented\).*All topics/);
    assert.match(error.message, /contact-form step 2 .*forward dependency fullstack-html-concept-attributes/);
    assert.match(error.message, /contact-form step 3 .*missing dependency absent/);
    assert.match(error.message, /contact-form step 5 .*duplicate dependencies/);
    assert.match(error.message, /contact-form step 6 .*explicit dependency list/);
    assert.match(error.message, /browser-request step 1 .*duplicates ID from contact-form step 4/);
    return true;
  });
});

test("cycles identify the offending step and dependency chain even when all steps are checked", () => {
  const milestones = milestoneFixtures();
  milestones[0].steps[0].prerequisites.push(contact[1]);
  assert.throws(() => previewToday({ milestones, completed: through(9) }),
    new RegExp(`contact-form step 2 .*cycle .*${contact[0]} -> ${contact[1]} -> ${contact[0]}`));
  const loop = milestoneFixtures(true);
  loop[0].predecessors.push(loop[1].id);
  assert.throws(() => validateMilestones(loop), /dependency cycle \(contact-form -> browser-request -> contact-form\)/);
});

test("an exercise must be declared, present as the final step, and an actual All topics exercise", () => {
  const milestones = milestoneFixtures();
  delete milestones[0].completionExercise;
  assert.throws(() => validateMilestones(milestones), /contact-form step 9 .*completion exercise/);
  milestones[0].steps.pop();
  milestones[0].completionExercise = contact[7];
  assert.throws(() => validateMilestones(milestones), /contact-form step 8 .*completion exercise/);
  const duplicate = milestoneFixtures();
  duplicate[1].id = duplicate[0].id;
  assert.throws(() => validateMilestones(duplicate), /Milestone 2 .*duplicates ID/);
});
