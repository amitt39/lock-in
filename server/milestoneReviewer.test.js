import assert from "node:assert/strict";
import test from "node:test";
import path from "../data/full-stack-learning-path.json" with { type: "json" };
import serverDraft from "../scripts/fixtures/http-server.json" with { type: "json" };
import { milestoneFixtures, reactStarterMilestone } from "../scripts/milestones.js";
import { createReviewerModel, runMilestoneReview } from "./milestoneReviewer.js";

const [starter] = milestoneFixtures();
const catalog = path.units.flatMap(({ steps }) => steps);
const goal = { target_role: "Junior Full-Stack Developer", primary_goal: "Become employable", target_date: "2027-04-30" };
const snapshot = {
  status: "ready", anchor: starter.id, chain: [starter.id], milestones: [], token: "lease",
  goal, checked: starter.steps.map(({ topicId }) => topicId), catalog,
};
const ref = (topicId) => catalog.findIndex((step) => step.topicId === topicId) + 1;
const answer = {
  ...serverDraft,
  exerciseRef: ref(serverDraft.completionExercise),
  extraRefs: [],
};

test("waiting, approved, missing-goal and leased reviews skip model and writes", async () => {
  for (const status of ["successor_exists", "no_goal", "review_in_progress", "waiting_for_postgresql"]) {
    const actual = await runMilestoneReview({
      claim: async () => ({ status }),
      finish: async () => assert.fail("unexpected write"),
      propose: async () => assert.fail("unexpected model call"),
    });
    assert.equal(actual, status);
  }
});

test("uses the saved goal and checkmarks, retries a bad ref, and saves the draft as pending", async () => {
  const attempts = [];
  let saved;
  const result = await runMilestoneReview({
    claim: async () => snapshot,
    propose: async (data, retry) => {
      attempts.push(retry);
      assert.deepEqual(data.goal, goal);
      assert.equal(data.approvedMilestones[0].complete, true);
      assert.equal(data.catalog[0][data.catalogColumns.indexOf("checked")], 1);
      return retry ? answer : { ...answer, exerciseRef: 0 };
    },
    finish: async (token, draft) => {
      assert.equal(token, snapshot.token);
      saved = draft;
      return "pending_saved";
    },
  });
  assert.equal(result, "pending_saved");
  assert.deepEqual(attempts, [false, true]);
  assert.equal(saved.approved, false);
  assert.deepEqual(saved.predecessors, [starter.id]);
  assert.equal(saved.steps.at(-1).topicId, serverDraft.completionExercise);
  assert.ok(saved.steps.at(-1).prerequisites.includes("fullstack-javascript-fundamentals-concept-functions"));
});

test("rejects unknown supporting topics and releases the lease after both attempts", async () => {
  let calls = 0;
  await assert.rejects(runMilestoneReview({
    claim: async () => snapshot,
    propose: async () => {
      calls += 1;
      return { ...answer, extraRefs: [0] };
    },
    finish: async (token, draft) => {
      assert.equal(token, snapshot.token);
      assert.equal(draft, null);
    },
  }), /valid milestone/);
  assert.equal(calls, 2);
});

test("passes through a stale publication status when the database state changed", async () => {
  const result = await runMilestoneReview({
    claim: async () => snapshot,
    propose: async () => answer,
    finish: async (_token, draft) => {
      assert.equal(draft.approved, false);
      return "stale";
    },
  });
  assert.equal(result, "stale");
});

test("model request uses JSON mode and sends the goal without the account ID or lease", async () => {
  const propose = createReviewerModel({
    endpoint: "https://model.example.test/v1/chat/completions", apiKey: "test-key", model: "model",
    request: async (_endpoint, init) => {
      const body = JSON.parse(init.body);
      assert.equal(body.response_format.type, "json_object");
      assert.deepEqual(JSON.parse(body.messages[1].content), { goal });
      assert.equal(init.redirect, "error");
      return Response.json({ choices: [{ finish_reason: "stop", message: { content: JSON.stringify(answer) } }] });
    },
  });
  assert.deepEqual(await propose({ goal }, false), answer);
});

test("does not immediately retry a rate limited model request", async () => {
  let requests = 0;
  const propose = createReviewerModel({
    endpoint: "https://model.example.test", apiKey: "test-key", model: "model",
    request: async () => {
      requests += 1;
      return Response.json({ error: { code: "rate_limit_exceeded" } }, { status: 429 });
    },
  });
  await assert.rejects(runMilestoneReview({
    claim: async () => snapshot,
    propose,
    finish: async (_token, draft) => assert.equal(draft, null),
  }), /HTTP 429/);
  assert.equal(requests, 1);
});

test("verified PostgreSQL completion drafts one pending portfolio workflow using existing topics", async () => {
  const databaseSteps = [
    "dbms-relational-model-what-is-the-relational-model",
    "fullstack-sql-and-postgresql-concept-tables-and-columns",
    "fullstack-sql-and-postgresql-concept-primary-and-foreign-keys",
    "fullstack-sql-and-postgresql-concept-relationships",
    "fullstack-sql-and-postgresql-concept-constraints",
    "fullstack-sql-and-postgresql-exercise-design-a-user-and-profile-schema",
    "fullstack-sql-and-postgresql-concept-crud-queries",
    "fullstack-node-js-concept-environment-variables",
    "fullstack-sql-and-postgresql-concept-postgresql-with-node-js",
    "fullstack-sql-and-postgresql-exercise-implement-database-migrations",
    "fullstack-sql-and-postgresql-exercise-connect-node-js-to-postgresql",
  ].map((id) => catalog[ref(id) - 1]);
  const database = {
    id: "verified-postgresql",
    title: "Save and verify a record",
    outcome: "Independently save and verify a PostgreSQL record.",
    predecessors: [serverDraft.id],
    steps: databaseSteps,
    completionExercise: databaseSteps.at(-1).topicId,
  };

  let saved;
  const result = await runMilestoneReview({
    claim: async () => ({
      ...snapshot,
      anchor: database.id,
      chain: [starter.id, serverDraft.id, database.id],
      milestones: [serverDraft, database],
      checked: [...snapshot.checked, ...serverDraft.steps, ...databaseSteps].map((step) => step.topicId ?? step),
      portfolio_ready: true,
    }),
    propose: async () => assert.fail("the first project follows the defined curriculum"),
    finish: async (token, draft) => {
      assert.equal(token, snapshot.token);
      saved = draft;
      return "pending_saved";
    },
  });
  assert.equal(result, "pending_saved");
  assert.equal(saved.approved, false);
  assert.equal(saved.predecessors[0], database.id);
  assert.deepEqual(saved.portfolioProject, { id: "feedback-tracker", name: "Feedback Tracker" });
  assert.match(saved.outcome, /after refreshing the page/);
  assert.equal(saved.completionExercise, "fullstack-asynchronous-javascript-exercise-implement-loading-error-and-empty-states");
  assert.equal(saved.steps.at(-1).topicId, saved.completionExercise);
  assert.ok(saved.steps.length <= 12);
});

test("a React-first account can get a React successor without completing HTML", async () => {
  const nextExercise = "fullstack-react-exercise-build-a-notes-application";
  const { id, completionExercise } = reactStarterMilestone;
  const result = await runMilestoneReview({
    claim: async () => ({
      ...snapshot, anchor: id, chain: [id],
      checked: reactStarterMilestone.steps.map(({ topicId }) => topicId),
    }),
    propose: async ({ exerciseOptions, approvedMilestones }) => {
      assert.equal(approvedMilestones[0].title, reactStarterMilestone.title);
      assert.deepEqual(exerciseOptions.map(({ ref: option }) => option), [ref(nextExercise)]);
      return { ...answer, exerciseRef: ref(nextExercise) };
    },
    finish: async (_token, draft) => {
      assert.equal(draft.approved, false);
      assert.deepEqual(draft.predecessors, [id]);
      assert.deepEqual(draft.steps, [{ topicId: nextExercise, prerequisites: [completionExercise] }]);
      return "pending_saved";
    },
  });
  assert.equal(result, "pending_saved");
});
