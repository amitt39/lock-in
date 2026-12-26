import assert from "node:assert/strict";
import test from "node:test";
import { createClient } from "@supabase/supabase-js";
import draft from "../../scripts/fixtures/http-server.json" with { type: "json" };
import { importServerProposal } from "../../scripts/importMilestoneProposal.js";
import { approveMilestoneProposal, readMilestoneProposals } from "./milestoneProposalStore.js";

const functions = "fullstack-javascript-fundamentals-concept-functions";
const exercise = "fullstack-node-js-exercise-create-an-http-server-without-express";

function fixture() {
  const rows = new Map();
  const calls = [];
  function connect(account, failApproval = false) {
    return createClient("http://127.0.0.1:54321", "test-key", {
      auth: { persistSession: false, autoRefreshToken: false },
      global: {
        async fetch(input, init) {
          const url = new URL(input);
          const route = url.pathname.slice("/rest/v1/".length);
          calls.push(route);
          const existing = rows.get(account);
          const body = init.body && JSON.parse(init.body);
          if (route === "milestone_proposals") {
            assert.equal(init.method, "GET");
            assert.equal(url.searchParams.get("user_id"), "eq." + account);
            return Response.json(existing ? [existing] : []);
          }
          assert.equal(init.method, "POST");
          if (route === "rpc/import_milestone_proposal") {
            assert.deepEqual(body, { p_draft: draft });
            const { approved, ...content } = body.p_draft;
            assert.equal(approved, false);
            const row = existing ?? { id: account + "-proposal", draft: content, status: "pending", approved_at: null };
            rows.set(account, row);
            return Response.json(row);
          }
          assert.equal(route, "rpc/approve_milestone_proposal");
          assert.deepEqual(Object.keys(body), ["p_proposal_id"]);
          if (failApproval || existing?.id !== body.p_proposal_id) {
            return Response.json({ message: "Approval failed" }, { status: 403 });
          }
          existing.status = "approved";
          existing.approved_at ??= new Date().toISOString();
          return Response.json(existing);
        },
      },
    });
  }
  return { connect, calls };
}

test("the reviewed draft imports pending, preserves its content and reuses the same proposal", async () => {
  const { connect } = fixture();
  const client = connect("one");
  assert.deepEqual(await readMilestoneProposals(client, "one"), []);
  const first = await importServerProposal(client);
  assert.deepEqual({ ...first.draft, approved: false }, draft);
  assert.equal(first.status, "pending");
  assert.equal(first.draft.steps.length, 10);
  assert.equal(first.draft.steps.at(-1).topicId, exercise);
  assert.deepEqual(first.draft.steps.at(-1).prerequisites, [
    "fullstack-node-js-concept-introduction-to-node-js",
    "fullstack-http-and-web-servers-concept-http-methods",
    "fullstack-http-and-web-servers-concept-http-status-codes",
    functions,
  ]);
  assert.deepEqual(await importServerProposal(client), first);
  assert.deepEqual(await readMilestoneProposals(connect("one"), "one"), [first]);
});

test("invalid milestones, missing Functions, pre-approval and hosted imports fail before any request", async () => {
  const { connect, calls } = fixture();
  const client = connect("one");
  const invalid = structuredClone(draft);
  invalid.steps[0].prerequisites = [exercise];
  await assert.rejects(importServerProposal(client, invalid), /forward dependency/);
  const old = structuredClone(draft);
  old.steps.at(-1).prerequisites.pop();
  await assert.rejects(importServerProposal(client, old), /Functions/);
  await assert.rejects(importServerProposal(client, { ...draft, approved: true }), /pending/);
  await assert.rejects(importServerProposal({ supabaseUrl: "https://example.test" }), /local Supabase/);
  assert.deepEqual(calls, []);
});

test("a failed approval leaves a pending proposal, retry and duplicate import preserve approval across reload", async () => {
  const { connect, calls } = fixture();
  const client = connect("one");
  const row = await importServerProposal(client);
  await assert.rejects(approveMilestoneProposal(connect("one", true), row.id), { message: "Approval failed" });
  assert.deepEqual(await readMilestoneProposals(connect("one"), "one"), [row]);
  const approved = await approveMilestoneProposal(client, row.id);
  assert.equal(approved.status, "approved");
  assert.deepEqual(await approveMilestoneProposal(client, row.id), approved);
  assert.deepEqual(await importServerProposal(client), approved);
  assert.deepEqual(await readMilestoneProposals(connect("one"), "one"), [approved]);
  assert.deepEqual([...new Set(calls)], [
    "rpc/import_milestone_proposal", "rpc/approve_milestone_proposal", "milestone_proposals",
  ]);
});

test("the same draft belongs to separate accounts and approval cannot target another account", async () => {
  const { connect } = fixture();
  const one = connect("one");
  const two = connect("two");
  const first = await importServerProposal(one);
  const second = await importServerProposal(two);
  assert.notEqual(first.id, second.id);
  await assert.rejects(approveMilestoneProposal(two, first.id), { message: "Approval failed" });
  await approveMilestoneProposal(one, first.id);
  assert.deepEqual(await readMilestoneProposals(two, "two"), [second]);
});
