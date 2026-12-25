import assert from "node:assert/strict";
import test from "node:test";
import { buildDailyChecklist } from "./dailyChecklist.js";

const tasks = {
  fullStack: { id: "form", title: "Build an interactive form" },
  dsa: { id: "array", title: "Solve an array problem" },
  aiLesson: { id: "rules", title: "Rule-based AI" },
  techNews: { id: "item", title: "Read one tech story" },
};

test("the daily checklist has four required tasks after DSA unlocks", () => {
  const checklist = buildDailyChecklist({ ...tasks, dsaReady: true });
  assert.deepEqual(checklist, [
    { slot: "full-stack", task: tasks.fullStack, required: true },
    { slot: "dsa", task: tasks.dsa, required: true },
    { slot: "ai-lesson", task: tasks.aiLesson, required: true },
    { slot: "tech-news", task: tasks.techNews, required: true },
  ]);
});

test("the daily checklist omits DSA before the programming foundations are ready", () => {
  const checklist = buildDailyChecklist({
    fullStack: tasks.fullStack,
    aiLesson: tasks.aiLesson,
    techNews: tasks.techNews,
    dsaReady: false,
  });
  assert.deepEqual(checklist.map(({ slot }) => slot), ["full-stack", "ai-lesson", "tech-news"]);
});

test("a required slot cannot be filled with a missing task", () => {
  assert.throws(
    () => buildDailyChecklist({ ...tasks, dsaReady: true, dsa: undefined }),
    /Missing task for the dsa slot/,
  );
});
