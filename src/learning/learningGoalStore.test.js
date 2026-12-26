import assert from "node:assert/strict";
import test from "node:test";
import { createClient } from "@supabase/supabase-js";
import { readLearningGoal, saveLearningGoal } from "./learningGoalStore.js";

const goal = {
  targetRole: "Junior Full-Stack Developer",
  primaryGoal: "Become employable as early as possible",
  targetDate: null,
};

function fixture() {
  const rows = new Map();
  function connect(account, failure) {
    return createClient("https://example.test", "test-key", {
      auth: { persistSession: false, autoRefreshToken: false },
      global: {
        async fetch(input, init) {
          const url = new URL(input);
          assert.equal(url.pathname, "/rest/v1/learning_goals");
          assert.equal(url.searchParams.get("select"), "target_role,primary_goal,target_date");
          if (failure) return Response.json({ message: failure }, { status: 403 });
          if (init.method === "GET") {
            const matches = url.searchParams.get("user_id") === `eq.${account}` && rows.has(account);
            return Response.json(matches ? [rows.get(account)] : []);
          }
          assert.equal(init.method, "POST");
          assert.equal(url.searchParams.get("on_conflict"), "user_id");
          assert.match(new Headers(init.headers).get("prefer"), /resolution=merge-duplicates/);
          const { user_id, ...fields } = JSON.parse(init.body);
          if (account !== user_id) return Response.json({ message: "Denied" }, { status: 403 });
          rows.set(user_id, fields);
          return Response.json(fields);
        },
      },
    });
  }
  return { connect, rows };
}

test("a missing goal stays null until the suggested goal is explicitly saved", async () => {
  const { connect, rows } = fixture();
  const client = connect("first");
  assert.equal(await readLearningGoal(client, "first"), null);
  assert.equal(rows.size, 0);
  assert.deepEqual(await saveLearningGoal(client, "first", goal), goal);
  assert.deepEqual(rows.get("first"), {
    target_role: goal.targetRole, primary_goal: goal.primaryGoal, target_date: null,
  });
  assert.deepEqual(await readLearningGoal(connect("first"), "first"), goal);
});

test("each review sees the latest edits across sessions, including a cleared calendar date", async () => {
  const { connect, rows } = fixture();
  const reviewer = connect("first");
  await saveLearningGoal(connect("first"), "first", goal);
  assert.deepEqual(await readLearningGoal(reviewer, "first"), goal);
  const updated = { targetRole: "Web developer", primaryGoal: "Build a portfolio", targetDate: "2027-04-15" };
  await saveLearningGoal(connect("first"), "first", { ...updated, primaryGoal: " Build a portfolio " });
  assert.deepEqual(await readLearningGoal(reviewer, "first"), updated);
  await saveLearningGoal(connect("first"), "first", { ...updated, targetDate: "" });
  assert.deepEqual(await readLearningGoal(reviewer, "first"), { ...updated, targetDate: null });
  assert.equal(rows.size, 1);
});

test("read failures are distinct from missing goals, and failed writes can be retried", async () => {
  const { connect } = fixture();
  const client = connect("first");
  const failing = connect("first", "Unavailable");
  await saveLearningGoal(client, "first", goal);
  const edited = { ...goal, primaryGoal: "Ship a working app" };
  await assert.rejects(readLearningGoal(failing, "first"), { message: "Unavailable" });
  await assert.rejects(saveLearningGoal(failing, "first", edited), { message: "Unavailable" });
  await assert.rejects(saveLearningGoal(client, "first", { ...goal, primaryGoal: "  " }), TypeError);
  await assert.rejects(saveLearningGoal(client, "first", { ...goal, targetRole: "" }), TypeError);
  assert.deepEqual(await readLearningGoal(client, "first"), goal);
  assert.deepEqual(await saveLearningGoal(client, "first", edited), edited);
});

test("goal reads and edits are scoped to the signed-in account", async () => {
  const { connect } = fixture();
  const first = connect("first");
  const second = connect("second");
  const other = { ...goal, targetRole: "Frontend developer" };
  await saveLearningGoal(first, "first", goal);
  await saveLearningGoal(second, "second", other);
  assert.equal(await readLearningGoal(second, "first"), null);
  await assert.rejects(saveLearningGoal(second, "first", other), { message: "Denied" });
  assert.deepEqual(await readLearningGoal(first, "first"), goal);
  assert.deepEqual(await readLearningGoal(second, "second"), other);
});
