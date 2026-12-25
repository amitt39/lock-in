import assert from "node:assert/strict";
import test from "node:test";
import { createClient } from "@supabase/supabase-js";
import aiConcepts from "../../data/ai-concepts.json" with { type: "json" };
import { loadAiConceptsToday } from "./aiConceptsToday.js";
import { completionKey, setTodayCompletion } from "./todayChecklistStore.js";

const userId = "first-account";
const orderedIds = aiConcepts.topics.flatMap(({ topics }) => topics.map(({ id }) => id));

function createTestClient() {
  const plans = new Map();
  const topics = new Set();
  const client = createClient("https://example.test", "test-key", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      async fetch(input, init) {
        const url = new URL(input);
        const table = url.pathname.split("/").at(-1);

        if (init.method === "GET") {
          assert.equal(url.searchParams.get("user_id"), `eq.${userId}`);
          if (table === "daily_plans") {
            const plan = plans.get(url.searchParams.get("plan_date").slice(3));
            return Response.json(plan ? [plan] : []);
          }
          assert.equal(table, "topic_completions");
          const ids = url.searchParams.get("topic_id").slice(4, -1).split(",");
          return Response.json(ids.filter((id) => topics.has(id)).map((topic_id) => ({ topic_id })));
        }

        if (init.method === "DELETE") {
          assert.equal(table, "topic_completions");
          assert.equal(url.searchParams.get("user_id"), `eq.${userId}`);
          topics.delete(url.searchParams.get("topic_id").slice(3));
          return new Response(null, { status: 204 });
        }

        assert.equal(init.method, "POST");
        const row = JSON.parse(init.body);
        assert.equal(row.user_id, userId);
        if (table === "daily_plans") {
          if (!plans.has(row.plan_date)) plans.set(row.plan_date, row);
        } else {
          assert.equal(table, "topic_completions");
          topics.add(row.topic_id);
        }
        return new Response(null, { status: 201 });
      },
    },
  });
  return { client, plans, topics };
}

test("Today assigns one AI Concepts topic, carries it into the next day, and advances only on a later day after completion", async () => {
  const { client, plans } = createTestClient();
  const start = "2026-12-25";
  const next = "2026-12-27";
  const afterDone = "2026-12-28";

  const first = await loadAiConceptsToday(client, { userId, date: start });
  assert.equal(first.plan.tasks.length, 1);
  const [entry] = first.plan.tasks;
  assert.equal(entry.slot, "ai-lesson");
  assert.equal(entry.task.id, orderedIds[0]);
  assert.equal(entry.task.moduleTitle, aiConcepts.topics[0].title);

  const carried = await loadAiConceptsToday(client, { userId, date: next });
  assert.deepEqual(carried.plan.tasks, [entry]);
  assert.equal(plans.has("2026-12-26"), false);
  await setTodayCompletion(client, { userId, date: next, entry, done: true });

  const reopened = await loadAiConceptsToday(client, { userId, date: next });
  assert.deepEqual(reopened.plan.tasks, [entry]);
  assert.ok(reopened.completed.has(completionKey(entry)));

  const following = await loadAiConceptsToday(client, { userId, date: afterDone });
  assert.equal(following.plan.tasks.length, 1);
  assert.equal(following.plan.tasks[0].task.id, orderedIds[1]);
  assert.equal(following.completed.size, 0);
});

test("an undone AI topic stays eligible the next day and existing curriculum completions are shared", async () => {
  const { client, topics } = createTestClient();
  topics.add(orderedIds[0]); // Completion already recorded in All topics.
  const date = "2026-12-25";
  const initial = await loadAiConceptsToday(client, { userId, date });
  const [entry] = initial.plan.tasks;
  assert.equal(entry.task.id, orderedIds[1]);

  await setTodayCompletion(client, { userId, date, entry, done: true });
  assert.ok(topics.has(orderedIds[1]));
  await setTodayCompletion(client, { userId, date, entry, done: false });

  const following = await loadAiConceptsToday(client, { userId, date: "2026-12-26" });
  assert.deepEqual(following.plan.tasks, [entry]);
  assert.equal(following.completed.size, 0);
});

test("finishing the AI Concepts curriculum does not create an empty saved plan", async () => {
  const { client, plans, topics } = createTestClient();
  for (const id of orderedIds) topics.add(id);
  assert.equal(await loadAiConceptsToday(client, { userId, date: "2026-12-25" }), null);
  assert.equal(plans.size, 0);
});
