import assert from "node:assert/strict";
import test from "node:test";
import { createClient } from "@supabase/supabase-js";
import subjects from "../../data/subjects.js";
import { loadStudyToday } from "./dsaConceptsToday.js";
import { completionKey, setTodayCompletion } from "./todayChecklistStore.js";

const userId = "test-account";
const first = "dsa-programming-fundamentals-concept-variables-and-constants";
const second = "dsa-programming-fundamentals-concept-conditional-statements";
const arrayStart = "dsa-arrays-concept-array-fundamentals";
const ai = { slot: "ai-lesson", task: { id: "ai-concepts-origins-what-is-ai", title: "What Is Artificial Intelligence?", topicId: "ai-concepts-origins-what-is-ai" }, required: true };

function createTestClient({ rpcError = false } = {}) {
  const plans = new Map();
  const completed = new Set();
  const requestedDsaIds = new Set();
  const client = createClient("https://example.test", "test-key", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      async fetch(input, init) {
        const url = new URL(input);
        const table = url.pathname.split("/").at(-1);
        const body = init.body ? JSON.parse(init.body) : null;
        if (table === "save_daily_dsa_concept") {
          if (rpcError) return Response.json({ code: "PGRST202" }, { status: 404 });
          const existing = plans.get(body.p_plan_date) ?? [];
          if (!existing.some(({ slot }) => slot === "dsa")) {
            plans.set(body.p_plan_date, [...existing, body.p_entry]);
          }
          return new Response(null, { status: 204 });
        }

        if (init.method === "POST") {
          assert.equal(body.user_id, userId);
          if (table === "daily_plans") {
            if (!plans.has(body.plan_date)) plans.set(body.plan_date, body.tasks);
          } else {
            assert.equal(table, "topic_completions");
            completed.add(body.topic_id);
          }
          return new Response(null, { status: 201 });
        }

        assert.equal(init.method, "GET");
        assert.equal(url.searchParams.get("user_id"), `eq.${userId}`);
        if (table === "daily_plans") {
          const plan_date = url.searchParams.get("plan_date").slice(3);
          const tasks = plans.get(plan_date);
          return Response.json(tasks ? [{ plan_date, tasks }] : []);
        }

        assert.equal(table, "topic_completions");
        const ids = url.searchParams.get("topic_id").slice(4, -1).split(",");
        if (ids.length > 1 && ids.every((id) => id.startsWith("dsa-"))) {
          for (const id of ids) requestedDsaIds.add(id);
        }
        return Response.json(ids.filter((id) => completed.has(id)).map((topic_id) => ({ topic_id })));
      },
    },
  });

  return { client, plans, completed, requestedDsaIds };
}

test("Today adds one DSA concept to an existing AI plan and carries it forward until checked off", async () => {
  const { client, plans } = createTestClient();
  const firstDate = "2026-12-25";
  const secondDate = "2026-12-26";
  plans.set(firstDate, [ai]);

  const initial = await loadStudyToday(client, { userId, date: firstDate });
  const [original, dsa] = initial.checklist.plan.tasks;
  assert.deepEqual(original, ai);
  assert.equal(dsa.slot, "dsa");
  assert.equal(dsa.task.topicId, first);
  assert.ok(dsa.task.theory);

  const carried = await loadStudyToday(client, { userId, date: secondDate });
  assert.equal(carried.checklist.plan.tasks.length, 2);
  assert.deepEqual(carried.checklist.plan.tasks.find(({ slot }) => slot === "dsa"), dsa);
  await setTodayCompletion(client, { userId, date: secondDate, entry: dsa, done: true });

  const reopened = await loadStudyToday(client, { userId, date: secondDate });
  assert.ok(reopened.checklist.completed.has(completionKey(dsa)));
  assert.deepEqual(reopened.checklist.plan.tasks.find(({ slot }) => slot === "dsa"), dsa);

  const next = await loadStudyToday(client, { userId, date: "2026-12-27" });
  assert.equal(next.checklist.plan.tasks.find(({ slot }) => slot === "dsa").task.id, second);
});

test("the daily sequence uses existing concepts and patterns and moves to arrays after programming basics", async () => {
  const { client, completed, requestedDsaIds } = createTestClient();
  await loadStudyToday(client, { userId, date: "2026-12-25" });

  const dsa = subjects.find(({ id }) => id === "dsa");
  const curriculum = new Map(dsa.topics.flatMap(({ topics }) =>
    topics.flatMap((group) => group.topics.map((topic) => [topic.id, topic.type])),
  ));
  assert.ok(requestedDsaIds.size > 2);
  for (const id of requestedDsaIds) {
    assert.ok(["concept", "pattern"].includes(curriculum.get(id)), id);
    if (id.startsWith("dsa-programming-fundamentals-")) completed.add(id);
  }

  const arrays = await loadStudyToday(client, { userId, date: "2026-12-26" });
  assert.equal(arrays.checklist.plan.tasks.find(({ slot }) => slot === "dsa").task.id, arrayStart);

  for (const id of requestedDsaIds) completed.add(id);
  const end = await loadStudyToday(client, { userId, date: "2026-12-27" });
  assert.equal(end.dsaComplete, true);
  assert.equal(end.checklist.plan.tasks.some(({ slot }) => slot === "dsa"), false);
});

test("the AI checklist still loads if DSA provisioning is unavailable", async () => {
  const { client, plans } = createTestClient({ rpcError: true });
  const date = "2026-12-25";
  plans.set(date, [ai]);

  const result = await loadStudyToday(client, { userId, date });
  assert.deepEqual(result.checklist.plan.tasks, [ai]);
  assert.equal(result.dsaUnavailable, true);
});
