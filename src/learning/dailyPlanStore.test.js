import assert from "node:assert/strict";
import test from "node:test";
import { createClient } from "@supabase/supabase-js";
import { localPlanDate, readDailyPlan } from "./dailyPlanStore.js";

test("saved plans are read only for the requested account and date", async () => {
  const plan = { plan_date: "2026-12-25", tasks: [], news_omitted: true };
  const other = { ...plan, news_omitted: false };
  const rows = [
    { user: "first-account", plan },
    { user: "second-account", plan: other },
  ];
  const client = createClient("https://example.test", "test-key", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      async fetch(input, init) {
        const url = new URL(input);
        assert.equal(init.method, "GET");
        assert.equal(url.pathname, "/rest/v1/daily_plans");
        assert.equal(url.searchParams.get("select"), "plan_date,tasks,news_omitted");
        const matches = rows.filter((row) =>
          url.searchParams.get("user_id") === `eq.${row.user}` &&
          url.searchParams.get("plan_date") === `eq.${row.plan.plan_date}`
        );
        return Response.json(matches.map((row) => row.plan));
      },
    },
  });

  assert.deepEqual(await readDailyPlan(client, "first-account", plan.plan_date), plan);
  assert.deepEqual(await readDailyPlan(client, "second-account", other.plan_date), other);
  assert.equal(await readDailyPlan(client, "first-account", "2026-12-26"), null);
});

test("the plan date follows the local calendar", () => {
  assert.equal(localPlanDate(new Date(2026, 0, 2, 23, 59)), "2026-01-02");
  assert.equal(localPlanDate(new Date(2026, 0, 3, 0, 0)), "2026-01-03");
});
