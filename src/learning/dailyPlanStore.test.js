import assert from "node:assert/strict";
import test from "node:test";
import { createClient } from "@supabase/supabase-js";
import { getOrCreateDailyPlan, localPlanDate } from "./dailyPlanStore.js";

const date = "2026-12-25";
const tasks = [{ slot: "full-stack", task: { id: "form", title: "Build a form" }, required: true }];

function createTestClient() {
  const rows = new Map();
  const rowKey = (user, day) => JSON.stringify([user, day]);
  const client = createClient("https://example.test", "test-key", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: async (input, init) => {
        const url = new URL(input);
        assert.equal(url.pathname, "/rest/v1/daily_plans");

        if (init.method === "POST") {
          const row = JSON.parse(init.body);
          assert.equal(url.searchParams.get("on_conflict"), "user_id,plan_date");
          assert.match(new Headers(init.headers).get("prefer"), /resolution=ignore-duplicates/);
          const key = rowKey(row.user_id, row.plan_date);
          if (!rows.has(key)) rows.set(key, { plan_date: row.plan_date, tasks: row.tasks });
          return new Response(null, { status: 201 });
        }

        const user = url.searchParams.get("user_id").slice(3);
        const day = url.searchParams.get("plan_date").slice(3);
        const row = rows.get(rowKey(user, day));
        return Response.json(row ? [row] : []);
      },
    },
  });

  return { client, rows };
}

test("reopening the same account and date returns the saved checklist without rebuilding", async () => {
  const { client, rows } = createTestClient();
  const options = { userId: "first-account", date };
  const saved = await getOrCreateDailyPlan(client, { ...options, buildChecklist: () => tasks });
  const reopened = await getOrCreateDailyPlan(client, {
    ...options,
    buildChecklist: () => assert.fail("The existing plan should prevent regeneration."),
  });

  assert.deepEqual(saved, { plan_date: date, tasks });
  assert.deepEqual(reopened, saved);
  assert.equal(rows.size, 1);
});

test("two requests for the same date both return the checklist that was saved first", async () => {
  const { client, rows } = createTestClient();
  const options = { userId: "first-account", date };
  const otherTasks = [{ ...tasks[0], task: { id: "api", title: "Build an endpoint" } }];

  const [first, second] = await Promise.all([
    getOrCreateDailyPlan(client, { ...options, buildChecklist: () => tasks }),
    getOrCreateDailyPlan(client, { ...options, buildChecklist: () => otherTasks }),
  ]);

  assert.deepEqual(second, first);
  assert.equal(rows.size, 1);
});

test("different dates and accounts have separate plans", async () => {
  const { client, rows } = createTestClient();
  const buildChecklist = () => tasks;

  await getOrCreateDailyPlan(client, { userId: "first-account", date, buildChecklist });
  await getOrCreateDailyPlan(client, { userId: "second-account", date, buildChecklist });
  await getOrCreateDailyPlan(client, {
    userId: "first-account",
    date: "2026-12-26",
    buildChecklist,
  });

  assert.equal(rows.size, 3);
});

test("the plan date follows the local calendar", () => {
  assert.equal(localPlanDate(new Date(2026, 0, 2, 23, 59)), "2026-01-02");
  assert.equal(localPlanDate(new Date(2026, 0, 3, 0, 0)), "2026-01-03");
});
