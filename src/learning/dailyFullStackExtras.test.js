import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import fullStackPath from "../../data/full-stack-learning-path.json" with { type: "json" };
import {
  fetchDailyFullStackExtras,
  latestExtrasComplete,
  readDailyFullStackExtras,
  requiredChecklistComplete,
  returnDailyFullStackExtra,
} from "./dailyFullStackExtras.js";
import { completionKey } from "./todayChecklistStore.js";

const date = "2026-12-26";
const today = () => date;
const intro = "fullstack-html-concept-introduction-to-html";
const documentStructure = "fullstack-html-concept-html-document-structure";
const assignmentId = "00000000-0000-4000-8000-000000000010";
const required = { slot: "full-stack", task: { id: intro, topicId: intro }, required: true };
const optional = { slot: "extras", task: { id: documentStructure, topicId: documentStructure }, required: false };

test("extras require every required checkmark and the assigned news, but never optional checkmarks", () => {
  const checklist = { plan: { tasks: [required, optional], news_omitted: false }, completed: new Set() };
  assert.equal(requiredChecklistComplete(checklist, "read"), false);
  checklist.completed.add(completionKey(required));
  assert.equal(requiredChecklistComplete(checklist, "unread"), false);
  assert.equal(requiredChecklistComplete(checklist, undefined), false);
  assert.equal(requiredChecklistComplete(checklist, "read"), true);
  assert.equal(requiredChecklistComplete(checklist, "absent"), true);
  checklist.plan.news_omitted = true;
  assert.equal(requiredChecklistComplete(checklist), true);
  checklist.plan.tasks = [];
  assert.equal(requiredChecklistComplete(checklist), false);
  checklist.plan.news_omitted = false;
  assert.equal(requiredChecklistComplete(checklist, "read"), true);
  assert.equal(requiredChecklistComplete(checklist, "absent"), false);
});

test("extras reopen from separate storage and retries send the same observed count", async () => {
  const requests = [];
  let attempts = 0;
  const client = {
    async rpc(name, args) {
      requests.push([name, args]);
      if (name === "fetch_daily_full_stack_extras") {
        return { error: ++attempts === 1 ? new Error("Unavailable") : null };
      }
      assert.equal(name, "read_daily_full_stack_extras");
      return { data: [{
        assignment_id: assignmentId, plan_date: date, topic_id: documentStructure,
        batch_start: 1, completed_at: null, completed_on: null,
      }] };
    },
  };
  const options = { date, count: 0, timeZone: "Asia/Kolkata" };
  await assert.rejects(fetchDailyFullStackExtras(client, options), /Unavailable/);
  const fetched = await fetchDailyFullStackExtras(client, options);
  assert.deepEqual(requests[1], requests[0]);
  assert.deepEqual(requests[1][1], { p_plan_date: date, p_expected_count: 0, p_time_zone: "Asia/Kolkata" });
  assert.deepEqual(await readDailyFullStackExtras(client, [date]), fetched);
  assert.deepEqual(fetched, [{
    assignmentId,
    date,
    batchStart: 1,
    entry: { ...optional, task: { ...optional.task, title: "HTML Document Structure" } },
    completed: false,
    completedOn: null,
  }]);
});

test("a failed return retries the original assignment and resolves the saved list just like refresh", async () => {
  const original = { date, assignmentId };
  const replacementId = "00000000-0000-4000-8000-000000000011";
  const requests = [];
  const client = {
    async rpc(name, args) {
      if (name === "return_daily_full_stack_extra") {
        requests.push(args);
        if (requests.length === 1) return { error: new Error("Unavailable") };
      } else {
        assert.equal(name, "read_daily_full_stack_extras");
        assert.deepEqual(args, { p_dates: [date] });
      }
      return { data: [{
        assignment_id: replacementId, plan_date: date, topic_id: documentStructure,
        batch_start: 1, completed_at: "2026-12-26T12:00:00Z", completed_on: date,
      }] };
    },
  };

  await assert.rejects(returnDailyFullStackExtra(client, original, today), /Unavailable/);
  const remaining = await returnDailyFullStackExtra(client, original, today);
  assert.deepEqual(requests, Array(2).fill({ p_plan_date: date, p_assignment_id: assignmentId }));
  assert.deepEqual(remaining, await readDailyFullStackExtras(client, [date]));
  assert.equal(remaining[0].assignmentId, replacementId);
  assert.equal(remaining[0].completed, true);
});

test("a Return click on yesterday's checklist requests a date refresh without a write", async () => {
  const client = { rpc: () => assert.fail("A stale assignment must stay untouched") };
  const result = await returnDailyFullStackExtra(client, { date, assignmentId }, () => "2026-12-27");
  assert.equal(result, null);
});

test("a return rejected across the learning-day cutoff requests a date refresh instead of a retry", async () => {
  let localDate = date;
  const client = {
    async rpc() {
      localDate = "2026-12-27";
      return { error: { code: "22023", message: "Only today's extras can be returned" } };
    },
  };
  const result = await returnDailyFullStackExtra(client, { date, assignmentId }, () => localDate);
  assert.equal(result, null);
});

test("returning the only unfinished extra unlocks Fetch more if the required day is complete", async () => {
  const client = { rpc: async () => ({ data: [] }) };
  const remaining = await returnDailyFullStackExtra(client, { date, assignmentId }, today);
  assert.deepEqual(remaining, []);
  assert.equal(latestExtrasComplete(remaining), true);
  const checklist = { plan: { tasks: [required], news_omitted: true }, completed: new Set() };
  assert.equal(requiredChecklistComplete(checklist), false);
  checklist.completed.add(completionKey(required));
  assert.equal(requiredChecklistComplete(checklist), true);
});

test("the latest batch gates another fetch", () => {
  assert.equal(latestExtrasComplete(null), false);
  assert.equal(latestExtrasComplete([]), true);
  const extras = [{ batchStart: 1, completed: false }, { batchStart: 2, completed: false }];
  assert.equal(latestExtrasComplete(extras), false);
  extras[1].completed = true;
  assert.equal(latestExtrasComplete(extras), true);
});

async function catalogRows(file) {
  const migration = await readFile(new URL(`../../supabase/migrations/${file}`, import.meta.url), "utf8");
  const values = migration.split("insert into public.full_stack_extra_steps")[1].split(";")[0];
  return Array.from(values.matchAll(/^  \((\d+), '([^']+)', ('\{\}'|array\[[^\]]*\]), (true|false)\)/gm),
    ([, position, topicId, required, prerequisiteOnly]) => ({
      position: Number(position), topicId, prerequisites: [...required.matchAll(/'([a-z0-9-]+)'/g)].map((match) => match[1]),
      prerequisiteOnly: prerequisiteOnly === "true",
    }));
}

test("catalog migrations match Today and preserve the starter and later topic positions", async () => {
  const original = await catalogRows("20261226000005_daily_full_stack_extras.sql");
  const milestone = await catalogRows("20261226000007_contact_form_milestone.sql");
  assert.equal(milestone.length, 9);
  const nodePostgresql = await catalogRows("20261226000012_node_postgresql_exercise.sql");
  assert.equal(nodePostgresql.length, 1);
  const reactStarter = await catalogRows("20261226000015_react_first_full_stack.sql");
  assert.equal(reactStarter.length, 3);
  const steps = [
    ...milestone,
    ...original.slice(7).map((step) => ({ ...step, position: step.position + 2 })),
    ...nodePostgresql,
    ...reactStarter,
  ];
  assert.deepEqual(steps.map(({ position }) => position), steps.map((_, index) => index + 1));
  const configured = fullStackPath.units.flatMap(({ steps }) => steps);
  const added = new Set(nodePostgresql.map(({ topicId }) => topicId));
  assert.deepEqual(steps.filter(({ topicId }) => !added.has(topicId)).map(({ topicId }) => topicId),
    configured.filter(({ topicId }) => !added.has(topicId)).map(({ topicId }) => topicId));
  assert.deepEqual(new Map(steps.map(({ position: _position, ...step }) => [step.topicId, step])),
    new Map(configured.map((step) => [step.topicId, { prerequisiteOnly: false, ...step }])));
});
