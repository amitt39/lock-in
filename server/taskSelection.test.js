import assert from "node:assert/strict";
import test from "node:test";
import { createTaskSelectionHandler } from "./taskSelectionHandler.js";

const userId = "00000000-0000-4000-8000-000000000001";
const date = "2026-12-26";
const tasks = [{
  slot: "full-stack", required: true,
  task: { id: "fullstack-syllabus-web-basics-html", topicId: "fullstack-syllabus-web-basics-html", title: "HTML" },
}];
const plan = { plan_date: date, tasks, news_omitted: true };

function fixture(savedPlan) {
  const requests = [];
  const handle = createTaskSelectionHandler({
    supabaseUrl: "https://example.test",
    supabaseKey: "test-key",
    requestBackend: async (url, init) => {
      const route = new URL(url);
      requests.push(route.pathname);
      assert.equal(new Headers(init.headers).get("authorization"), "Bearer test-token");
      if (route.pathname === "/auth/v1/user") return Response.json({ id: userId });
      if (route.pathname === "/rest/v1/daily_plans") {
        assert.equal(route.searchParams.get("user_id"), `eq.${userId}`);
        assert.equal(route.searchParams.get("plan_date"), `eq.${date}`);
        return Response.json(savedPlan ? [savedPlan] : []);
      }
      if (route.pathname === "/rest/v1/rpc/next_syllabus_topics") {
        return Response.json([{ topic_id: tasks[0].task.id, track: tasks[0].slot, title: tasks[0].task.title }]);
      }
      assert.equal(route.pathname, "/rest/v1/rpc/open_syllabus_day");
      assert.deepEqual(JSON.parse(init.body), { p_plan_date: date });
      savedPlan = plan;
      return new Response(null, { status: 204 });
    },
  });
  const post = (path, { body = { date }, token = "test-token" } = {}) => handle(new Request(
    `https://example.test/api/${path}`,
    { method: "POST", headers: token ? { Authorization: `Bearer ${token}` } : {}, body: JSON.stringify(body) },
  ));
  return { post, requests };
}

test("Today creates a fresh checklist once and reopens it on repeat requests", async () => {
  const { post, requests } = fixture();
  for (let opening = 0; opening < 2; opening++) {
    const response = await post("today-plan");
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { plan });
  }
  assert.equal(requests.filter((path) => path.endsWith("/open_syllabus_day")).length, 1);
});

test("Today returns a saved day unchanged, including retired topics", async () => {
  const saved = { ...plan, tasks: [{ slot: "ai-lesson", task: { id: "retired", title: "Retired topic" } }] };
  const { post, requests } = fixture(saved);
  assert.deepEqual(await (await post("today-plan")).json(), { plan: saved });
  assert.deepEqual(requests, ["/auth/v1/user", "/rest/v1/daily_plans"]);
});

test("the selection endpoint is read-only and unauthorized or malformed requests stop before Supabase", async () => {
  const { post, requests } = fixture();
  assert.equal((await post("today-plan", { token: null })).status, 401);
  assert.equal((await post("today-plan", { body: { date: "2026-02-30" } })).status, 400);
  assert.deepEqual(requests, []);
  assert.deepEqual(await (await post("task-selection")).json(), { date, tasks });
  assert.deepEqual(requests, ["/auth/v1/user", "/rest/v1/rpc/next_syllabus_topics"]);
});
