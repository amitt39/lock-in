import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import dsaRoadmap from "../../data/dsa-practice-roadmap.json" with { type: "json" };
import {
  fetchDailyExtras,
  trackExtrasComplete,
  readDailyExtras,
  requiredChecklistComplete,
  returnDailyExtra,
} from "./dailyExtras.js";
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
  assert.equal(requiredChecklistComplete(checklist), true);
  checklist.plan.news_omitted = false;
  assert.equal(requiredChecklistComplete(checklist, "read"), true);
  assert.equal(requiredChecklistComplete(checklist, "absent"), true);
});

test("extras reopen from separate storage and retries send the same observed count", async () => {
  const requests = [];
  const dsaTopic = dsaRoadmap[0].topicIds[1];
  let attempts = 0;
  const client = {
    async rpc(name, args) {
      requests.push([name, args]);
      if (name === "fetch_daily_extras") {
        return { error: ++attempts === 1 ? new Error("Unavailable") : null };
      }
      assert.equal(name, "read_daily_extras");
      return { data: [{
        assignment_id: assignmentId, plan_date: date, topic_id: dsaTopic, track: "dsa",
        batch_start: 1, completed_at: null, completed_on: null,
      }] };
    },
  };
  const options = { date, track: "dsa", count: 0, timeZone: "Asia/Kolkata" };
  await assert.rejects(fetchDailyExtras(client, options), /Unavailable/);
  const fetched = await fetchDailyExtras(client, options);
  assert.deepEqual(requests[1], requests[0]);
  assert.deepEqual(requests[1][1], { p_plan_date: date, p_expected_count: 0, p_track: "dsa", p_time_zone: "Asia/Kolkata" });
  assert.deepEqual(await readDailyExtras(client, [date]), fetched);
  assert.deepEqual(fetched, [{
    assignmentId,
    date,
    batchStart: 1,
    track: "dsa",
    entry: {
      slot: "extras", required: false,
      task: { id: dsaTopic, topicId: dsaTopic, title: "Primitive and Non-Primitive Data Types" },
    },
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
      if (name === "return_daily_extra") {
        requests.push(args);
        if (requests.length === 1) return { error: new Error("Unavailable") };
      } else {
        assert.equal(name, "read_daily_extras");
        assert.deepEqual(args, { p_dates: [date] });
      }
      return { data: [{
        assignment_id: replacementId, plan_date: date, topic_id: documentStructure,
        batch_start: 1, completed_at: "2026-12-26T12:00:00Z", completed_on: date,
      }] };
    },
  };

  await assert.rejects(returnDailyExtra(client, original, today), /Unavailable/);
  const remaining = await returnDailyExtra(client, original, today);
  assert.deepEqual(requests, Array(2).fill({ p_plan_date: date, p_assignment_id: assignmentId }));
  assert.deepEqual(remaining, await readDailyExtras(client, [date]));
  assert.equal(remaining[0].assignmentId, replacementId);
  assert.equal(remaining[0].completed, true);
});

test("a Return click on yesterday's checklist requests a date refresh without a write", async () => {
  const client = { rpc: () => assert.fail("A stale assignment must stay untouched") };
  const result = await returnDailyExtra(client, { date, assignmentId }, () => "2026-12-27");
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
  const result = await returnDailyExtra(client, { date, assignmentId }, () => localDate);
  assert.equal(result, null);
});

test("returning the only unfinished extra unlocks Fetch more if the required day is complete", async () => {
  const client = { rpc: async () => ({ data: [] }) };
  const remaining = await returnDailyExtra(client, { date, assignmentId }, today);
  assert.deepEqual(remaining, []);
  assert.equal(trackExtrasComplete(remaining), true);
  const checklist = { plan: { tasks: [required], news_omitted: true }, completed: new Set() };
  assert.equal(requiredChecklistComplete(checklist), false);
  checklist.completed.add(completionKey(required));
  assert.equal(requiredChecklistComplete(checklist), true);
});

test("any unfinished batch gates another fetch for its track", () => {
  assert.equal(trackExtrasComplete(null), false);
  assert.equal(trackExtrasComplete([]), true);
  const extras = [{ batchStart: 1, completed: false }, { batchStart: 2, completed: false }];
  assert.equal(trackExtrasComplete(extras), false);
  extras[1].completed = true;
  assert.equal(trackExtrasComplete(extras), false);
  extras[0].completed = true;
  assert.equal(trackExtrasComplete(extras), true);
});

test("DSA extras use the same ordered concepts and prerequisites as Today", async () => {
  const migration = await readFile(new URL(
    "../../supabase/migrations/20261226000016_dsa_extras.sql", import.meta.url,
  ), "utf8");
  assert.deepEqual(JSON.parse(migration.split("$roadmap$")[1]), dsaRoadmap);
});
