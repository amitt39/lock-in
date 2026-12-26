import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import fullStackPath from "../../data/full-stack-learning-path.json" with { type: "json" };
import {
  fetchDailyFullStackExtras,
  latestExtrasComplete,
  readDailyFullStackExtras,
  requiredChecklistComplete,
} from "./dailyFullStackExtras.js";
import { completionKey } from "./todayChecklistStore.js";

const date = "2026-12-26";
const intro = "fullstack-html-concept-introduction-to-html";
const documentStructure = "fullstack-html-concept-html-document-structure";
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
        plan_date: date, topic_id: documentStructure,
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
    date,
    batchStart: 1,
    entry: { ...optional, task: { ...optional.task, title: "HTML Document Structure" } },
    completed: false,
    completedOn: null,
  }]);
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

test("the contact form catalog update matches Today and leaves the later roadmap in order", async () => {
  const original = await catalogRows("20261226000005_daily_full_stack_extras.sql");
  const milestone = await catalogRows("20261226000007_contact_form_milestone.sql");
  assert.equal(milestone.length, 9);
  const steps = [...milestone, ...original.slice(7).map((step) => ({ ...step, position: step.position + 2 }))];
  assert.deepEqual(steps, fullStackPath.units.flatMap(({ steps }) => steps).map((step, index) => ({
    prerequisiteOnly: false, ...step, position: index + 1,
  })));
});
