import assert from "node:assert/strict";
import test from "node:test";
import { createClient } from "@supabase/supabase-js";
import units from "../../data/dsa-practice-roadmap.json" with { type: "json" };
import subjects from "../../data/subjects.js";
import { loadStudyToday, selectDsaTopic } from "./dsaConceptsToday.js";
import { completionKey, setTodayCompletion } from "./todayChecklistStore.js";

const userId = "test-account";
const first = "dsa-programming-fundamentals-concept-variables-and-constants";
const second = "dsa-programming-fundamentals-concept-primitive-and-non-primitive-data-types";
const ai = { slot: "ai-lesson", task: { id: "ai-concepts-origins-what-is-ai", title: "What Is Artificial Intelligence?", topicId: "ai-concepts-origins-what-is-ai" }, required: true };

function createTestClient({ rpcError = false } = {}) {
  const plans = new Map();
  const completed = new Set();
  const dsaPageStarts = [];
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
        const filters = url.searchParams.getAll("topic_id");
        if (filters.includes("like.dsa-%")) {
          assert.equal(url.searchParams.get("order"), "topic_id.asc");
          const after = filters.find((filter) => filter.startsWith("gt."))?.slice(3);
          dsaPageStarts.push(after);
          const ids = [...completed].filter((id) => id.startsWith("dsa-") && (after === undefined || id > after)).sort();
          return Response.json(ids.slice(0, Number(url.searchParams.get("limit"))).map((topic_id) => ({ topic_id })));
        }
        const ids = filters[0].slice(4, -1).split(",");
        return Response.json(ids.filter((id) => completed.has(id)).map((topic_id) => ({ topic_id })));
      },
    },
  });

  return { client, plans, completed, dsaPageStarts };
}

test("Today adds one DSA concept to an existing AI plan and carries it forward until checked off", async () => {
  const { client, plans } = createTestClient();
  const firstDate = "2026-12-25";
  const secondDate = "2026-12-26";
  plans.set(firstDate, [ai]);

  const initial = await loadStudyToday(client, { userId, date: firstDate });
  const [original, dsa] = initial.checklist.plan.tasks;
  assert.deepEqual(original, ai);
  assert.deepEqual(dsa, {
    slot: "dsa",
    task: { id: first, topicId: first, title: "Variables and Constants" },
    required: true,
  });

  const carried = await loadStudyToday(client, { userId, date: secondDate });
  assert.equal(carried.checklist.plan.tasks.length, 2);
  assert.deepEqual(carried.checklist.plan.tasks.find(({ slot }) => slot === "dsa"), dsa);
  await setTodayCompletion(client, { userId, date: secondDate, entry: dsa, done: true });

  const reopened = await loadStudyToday(client, { userId, date: secondDate });
  assert.ok(reopened.checklist.completed.has(completionKey(dsa)));
  assert.deepEqual(reopened.checklist.plan.tasks.find(({ slot }) => slot === "dsa"), dsa);

  const next = await loadStudyToday(client, { userId, date: "2026-12-27" });
  assert.equal(next.checklist.plan.tasks.find(({ slot }) => slot === "dsa").task.id, second);
  assert.deepEqual(plans.get(firstDate), [ai, dsa]);
  assert.equal(plans.get(secondDate).filter(({ slot }) => slot === "dsa").length, 1);
});

test("the crosswalk contains each trackable DSA concept and pattern once with earlier prerequisites", () => {
  const dsa = subjects.find(({ id }) => id === "dsa");
  const curriculum = dsa.topics.flatMap(({ topics }) =>
    topics.flatMap((group) => group.topics),
  ).filter(({ type }) => type === "concept" || type === "pattern");
  const ids = units.flatMap(({ topicIds }) => topicIds);
  assert.equal(ids.length, new Set(ids).size);
  assert.deepEqual(new Set(ids), new Set(curriculum.map(({ id }) => id)));
  const earlier = new Set();
  for (const { order, prerequisites, topicIds } of units) {
    assert.equal(order, earlier.size + 1);
    assert.ok(topicIds.length);
    assert.ok(prerequisites.every((required) => earlier.has(required)));
    earlier.add(order);
  }
});

test("a missing prerequisite blocks the earliest unfinished unit without selecting a later one", () => {
  // The generator rejects this order. A selector handed an inconsistent sequence must stop.
  const blocked = [
    { order: 2, prerequisites: [1], topicIds: ["dependent"] },
    { order: 3, prerequisites: [], topicIds: ["independent"] },
    { order: 1, prerequisites: [], topicIds: ["first", "second"] },
  ];
  assert.deepEqual(selectDsaTopic(blocked, new Set(["first"])), { blocked: true });
  const ordered = [blocked[2], blocked[0], blocked[1]];
  assert.deepEqual(selectDsaTopic(ordered, new Set(["first", "independent"])), { topicId: "second" });
  assert.deepEqual(selectDsaTopic(ordered, new Set(["first", "second"])), { topicId: "dependent" });
});

test("Today reuses All topics completions and advances from array basics to strings", async () => {
  const { client, completed } = createTestClient();
  for (const id of units.slice(0, 3).flatMap(({ topicIds }) => topicIds)) completed.add(id);
  const strings = await loadStudyToday(client, { userId, date: "2026-12-26" });
  assert.match(strings.checklist.plan.tasks.find(({ slot }) => slot === "dsa").task.id, /^dsa-strings-/);
  assert.equal(strings.checklist.plan.tasks.find(({ slot }) => slot === "dsa").task.id, units[3].topicIds[0]);
});

test("Today finds the last unchecked concept across completion pages and reports a finished roadmap", async () => {
  const { client, completed, dsaPageStarts } = createTestClient();
  const ids = units.flatMap(({ topicIds }) => topicIds);
  const last = ids.pop();
  for (const id of ids) completed.add(id);
  const finalTopic = await loadStudyToday(client, { userId, date: "2026-12-26" });
  assert.equal(finalTopic.checklist.plan.tasks.find(({ slot }) => slot === "dsa").task.id, last);
  assert.ok(dsaPageStarts.some(Boolean));

  completed.add(last);
  const end = await loadStudyToday(client, { userId, date: "2026-12-28" });
  assert.equal(end.dsaComplete, true);
  assert.equal(end.checklist.plan.tasks.some(({ slot }) => slot === "dsa"), false);
});

test("a valid legacy assignment stays pinned for its saved day", async () => {
  const { client, plans, completed, dsaPageStarts } = createTestClient();
  const date = "2026-12-25";
  const id = "dsa-arrays-concept-array-fundamentals";
  const legacy = {
    slot: "dsa",
    task: { id, topicId: id, title: "Array Fundamentals", theory: "Read and traverse an array." },
    required: true,
  };
  plans.set(date, [ai, legacy]);
  completed.add(id);

  const result = await loadStudyToday(client, { userId, date });
  assert.deepEqual(result.checklist.plan.tasks, [ai, legacy]);
  assert.ok(result.checklist.completed.has(completionKey(legacy)));
  assert.deepEqual(dsaPageStarts, []);
});

test("the AI checklist still loads if DSA provisioning is unavailable", async () => {
  const { client, plans } = createTestClient({ rpcError: true });
  const date = "2026-12-25";
  plans.set(date, [ai]);

  const result = await loadStudyToday(client, { userId, date });
  assert.deepEqual(result.checklist.plan.tasks, [ai]);
  assert.equal(result.dsaUnavailable, true);
});
