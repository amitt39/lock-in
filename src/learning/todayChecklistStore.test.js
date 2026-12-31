import assert from "node:assert/strict";
import test from "node:test";
import { createClient } from "@supabase/supabase-js";
import { completionKey, loadTodayChecklist, setTodayCompletion } from "./todayChecklistStore.js";

const userId = "first-account";
const date = "2026-12-25";
const formId = "fullstack-html-concept-forms";
const formExercise = "fullstack-html-exercise-build-a-registration-form";
const curriculum = {
  slot: "full-stack", task: { id: formId, title: "Forms", topicId: formId }, required: true,
};
const practice = {
  slot: "full-stack", task: { id: formExercise, title: "Build a Registration Form" }, required: false,
};
const plan = { plan_date: date, tasks: [curriculum, practice] };

function createTestClient(savedPlan = plan) {
  const requests = [];
  const topics = new Set();
  const checklist = new Map();
  const client = createClient("https://example.test", "test-key", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: async (input, init) => {
        const url = new URL(input);
        const table = url.pathname.split("/").at(-1);
        const body = init.body ? JSON.parse(init.body) : null;
        requests.push({ table, method: init.method, url, body });

        if (init.method === "GET") {
          assert.equal(url.searchParams.get("user_id"), `eq.${userId}`);
          if (table === "topic_completions") {
            assert.equal(url.searchParams.get("topic_id"), `in.(${formId})`);
            return Response.json([...topics].map((topic_id) => ({ topic_id })));
          }

          assert.equal(url.searchParams.get("plan_date"), `eq.${date}`);
          if (table === "daily_plans") return Response.json(savedPlan ? [savedPlan] : []);
          assert.equal(table, "daily_task_completions");
          return Response.json([...checklist].map(([task_id, slot]) => ({ slot, task_id })));
        }

        if (table === "topic_completions") {
          if (init.method === "POST") topics.add(body.topic_id);
          else topics.delete(url.searchParams.get("topic_id").slice(3));
        } else {
          assert.equal(table, "daily_task_completions");
          if (init.method === "POST") checklist.set(body.task_id, body.slot);
          else checklist.delete(url.searchParams.get("task_id").slice(3));
        }
        return new Response(null, { status: init.method === "POST" ? 201 : 204 });
      },
    },
  });
  return { client, requests };
}

test("Today reads an existing checklist and leaves a missing day empty", async () => {
  const { client, requests } = createTestClient(null);
  assert.equal(await loadTodayChecklist(client, { userId, date }), null);
  assert.deepEqual(requests.map(({ table, method }) => [table, method]), [["daily_plans", "GET"]]);
});

test("unchecking an extra clears only its All topics checkmark", async () => {
  const { client, requests } = createTestClient();
  const entry = { slot: "extras", task: curriculum.task, required: false };
  await setTodayCompletion(client, { userId, date, entry, done: true });
  await setTodayCompletion(client, { userId, date, entry, done: false });
  assert.deepEqual(requests.map(({ table, method }) => [table, method]), [
    ["topic_completions", "POST"],
    ["topic_completions", "DELETE"],
  ]);
  assert.deepEqual(Object.fromEntries(requests[1].url.searchParams), {
    user_id: `eq.${userId}`, topic_id: `eq.${formId}`,
  });
  const reopened = await loadTodayChecklist(client, { userId, date });
  assert.equal(reopened.completed.has(completionKey(entry)), false);
});

test("curriculum completion is shared and practical completion survives reopening separately", async () => {
  const { client, requests } = createTestClient();

  await setTodayCompletion(client, { userId, date, entry: curriculum, done: true });
  await setTodayCompletion(client, { userId, date, entry: practice, done: true });
  assert.deepEqual(requests[0].body, { user_id: userId, topic_id: formId });
  assert.deepEqual(requests[1].body, {
    user_id: userId, plan_date: date, slot: practice.slot, task_id: practice.task.id,
  });

  const reopened = await loadTodayChecklist(client, { userId, date });
  assert.deepEqual(reopened.plan, plan);
  assert.deepEqual(reopened.completed, new Set([completionKey(curriculum), completionKey(practice)]));

  await setTodayCompletion(client, { userId, date, entry: practice, done: false });
  const undo = requests.at(-1);
  assert.equal(undo.method, "DELETE");
  assert.deepEqual(Object.fromEntries(undo.url.searchParams), {
    user_id: `eq.${userId}`, plan_date: `eq.${date}`, slot: `eq.${practice.slot}`, task_id: `eq.${practice.task.id}`,
  });
  const afterUndo = await loadTodayChecklist(client, { userId, date });
  assert.deepEqual(afterUndo.completed, new Set([completionKey(curriculum)]));
});

test("Today reopens retired topics and preserves saved titles", async () => {
  const retired = { ...curriculum, task: { ...curriculum.task, title: "Old saved title" } };
  const missing = { slot: "ai-lesson", task: { id: "retired-topic", title: "Saved AI lesson" }, required: true };
  const { client } = createTestClient({ ...plan, tasks: [retired, missing] });

  const result = await loadTodayChecklist(client, { userId, date });
  assert.deepEqual(result.plan.tasks, [retired, missing]);
  await setTodayCompletion(client, { userId, date, entry: missing, done: true });
  const reopened = await loadTodayChecklist(client, { userId, date });
  assert.deepEqual(reopened.completed, new Set([completionKey(missing)]));
});
