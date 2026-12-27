import assert from "node:assert/strict";
import test from "node:test";
import { createClient } from "@supabase/supabase-js";
import dsaUnits from "../data/dsa-practice-roadmap.json" with { type: "json" };
import defaultFullStackPath from "../data/full-stack-learning-path.json" with { type: "json" };
import subjects from "../data/subjects.js";
import serverDraft from "../scripts/fixtures/http-server.json" with { type: "json" };
import { aiConceptTopicIds } from "../src/learning/aiConceptsToday.js";
import { readDailyTechNews } from "../src/learning/dailyTechNews.js";
import { openTodayChecklist } from "../src/learning/openTodayChecklist.js";
import { completionKey } from "../src/learning/todayChecklistStore.js";
import { createTaskSelectionHandler } from "./taskSelectionHandler.js";
import { createTaskSelectionModel } from "./taskSelectionModel.js";

const userId = "signed-in-account";
const token = "user-access-token";
const date = "2026-12-26";
const html = "fullstack-html-concept-introduction-to-html";
const documentStructure = "fullstack-html-concept-html-document-structure";
const attributes = "fullstack-html-concept-attributes";
const forms = "fullstack-html-concept-forms";
const inputTypes = "fullstack-html-concept-input-types";
const labels = "fullstack-html-concept-labels";
const formSubmission = "fullstack-html-concept-form-submission";
const nativeValidation = "fullstack-html-concept-native-form-validation";
const contactForm = "fullstack-html-exercise-build-a-contact-form-with-native-validation";
const contactMilestone = [
  { topicId: html, prerequisites: [] },
  { topicId: documentStructure, prerequisites: [html] },
  { topicId: attributes, prerequisites: [html] },
  { topicId: forms, prerequisites: [documentStructure, attributes] },
  { topicId: inputTypes, prerequisites: [forms] },
  { topicId: labels, prerequisites: [forms] },
  { topicId: formSubmission, prerequisites: [forms] },
  { topicId: nativeValidation, prerequisites: [inputTypes, formSubmission] },
  { topicId: contactForm, prerequisites: [labels, nativeValidation] },
];
const finishedStarter = contactMilestone.map(({ topicId }) => topicId);
const serverIds = serverDraft.steps.map(({ topicId }) => topicId);
const relationalModel = "dbms-relational-model-what-is-the-relational-model";
const tablesAndColumns = "fullstack-sql-and-postgresql-concept-tables-and-columns";
const keys = "fullstack-sql-and-postgresql-concept-primary-and-foreign-keys";
const defaultFullStackSteps = defaultFullStackPath.units.flatMap(({ steps }) => steps);
const trackTopics = {
  "full-stack": defaultFullStackSteps.map(({ topicId }) => topicId),
  dsa: dsaUnits.flatMap(({ topicIds }) => topicIds),
  "ai-lesson": aiConceptTopicIds,
};
const learningSlots = Object.keys(trackTopics);
const allLearningTopics = Object.values(trackTopics).flat();
const dsa = "dsa-programming-fundamentals-concept-variables-and-constants";
const nextDsa = "dsa-programming-fundamentals-concept-primitive-and-non-primitive-data-types";
const ai = "ai-concepts-origins-what-is-ai";
const nextAi = "ai-concepts-origins-turing-test";
const path = [
  { topicId: html, prerequisites: [] },
  { topicId: forms, prerequisites: [html] },
  { topicId: formSubmission, prerequisites: [forms] },
];
const old = { id: "article-old", title: "How browsers handle navigation", url: "https://example.com/navigation" };
const fresh = { id: "article-fresh", title: "How to debug form submissions", url: "https://example.com/forms" };
const another = { id: "article-another", title: "How to test frontend flows", url: "https://example.com/testing" };
const pickFirst = ({ candidates }) => Object.fromEntries(
  Object.entries(candidates).map(([slot, choices]) => [slot, choices[0].id]),
);

function harness({
  planDate = date,
  fullStackPath,
  activeSteps = contactMilestone,
  dsaRoadmap,
  completed = [],
  stories = [old, fresh, another],
  loadStories = () => stories,
  savedStory,
  savedPlan,
  saveFails = false,
  model = pickFirst,
} = {}) {
  let plan = savedPlan;
  let news = savedStory ? { story: savedStory, is_read: true } : null;
  const modelCalls = [];
  const requests = [];
  const saves = [];
  async function requestBackend(input, init) {
    const url = new URL(input);
    requests.push([url.pathname, init.method]);
    const authorization = new Headers(init.headers).get("Authorization");
    if (url.pathname === "/auth/v1/user") {
      assert.equal(init.method, "GET");
      return authorization === `Bearer ${token}`
        ? Response.json({ id: userId })
        : Response.json({ msg: "Invalid token" }, { status: 401 });
    }

    assert.equal(authorization, `Bearer ${token}`);
    if (url.pathname === "/rest/v1/rpc/save_agent_daily_plan") {
      assert.equal(init.method, "POST");
      const { p_plan_date, p_tasks, p_story } = JSON.parse(init.body);
      assert.equal(p_plan_date, planDate);
      assert.ok(p_tasks.every(({ slot }) => learningSlots.includes(slot)));
      saves.push({ tasks: p_tasks, story: p_story });
      if (saveFails) return Response.json({ code: "23505" }, { status: 409 });
      if (!plan) {
        plan = { plan_date: planDate, tasks: p_tasks, news_omitted: p_story === null };
        if (p_story !== null) news ??= { story: p_story, is_read: false };
      }
      return new Response(null, { status: 204 });
    }

    assert.equal(init.method, "GET");
    if (url.pathname === "/rest/v1/rpc/read_full_stack_milestone") {
      assert.deepEqual([...url.searchParams], [["order", "step_number.asc"]]);
      if (!activeSteps) return Response.json({ code: "unavailable" }, { status: 400 });
      if (activeSteps.every(({ topicId }) => completed.includes(topicId))) return Response.json([]);
      return Response.json(activeSteps.map(({ topicId, prerequisites, prerequisiteOnly }, index) => ({
        step_number: index + 1, topic_id: topicId, prerequisite_only: Boolean(prerequisiteOnly),
        completed: completed.includes(topicId),
        eligible: !completed.includes(topicId) && prerequisites.every((id) => completed.includes(id)),
      })));
    }
    assert.equal(url.searchParams.get("user_id"), `eq.${userId}`);
    if (url.pathname === "/rest/v1/daily_plans") {
      assert.equal(url.searchParams.get("plan_date"), `eq.${planDate}`);
      return Response.json(plan ? [plan] : []);
    }
    if (url.pathname === "/rest/v1/topic_completions") {
      const filter = url.searchParams.get("topic_id");
      let ids = completed;
      if (filter?.startsWith("in.")) {
        const selected = new Set(filter.slice(4, -1).split(","));
        ids = completed.filter(id => selected.has(id));
      } else if (filter?.startsWith("gt.")) {
        ids = completed.filter(id => id > filter.slice(3));
      }
      const limit = Number(url.searchParams.get("limit") ?? ids.length);
      return Response.json([...ids].sort().slice(0, limit).map((topic_id) => ({ topic_id })));
    }

    assert.equal(url.pathname, "/rest/v1/daily_tech_news");
    if (url.searchParams.has("story_id")) return Response.json([{ story_id: old.id }]);
    assert.equal(url.searchParams.get("news_date"), `eq.${planDate}`);
    return Response.json(news ? [news] : []);
  }

  const handler = createTaskSelectionHandler({
    supabaseUrl: "https://app.example.test",
    supabaseKey: "publishable-key",
    fullStackPath,
    dsaRoadmap,
    loadStories: async () => {
      assert.equal(savedStory, undefined, "Today should reuse its saved story");
      return loadStories();
    },
    model: (input) => {
      modelCalls.push(input);
      return model(input);
    },
    requestBackend,
  });
  const send = ({ pathname = "/api/task-selection", accessToken = token, body = { date: planDate } } = {}) => handler(
    new Request(`http://localhost${pathname}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify(body),
    }),
  );
  const client = createClient("https://app.example.test", "publishable-key", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` }, fetch: requestBackend },
  });
  client.auth.getSession = async () => ({ data: { session: { access_token: token, user: { id: userId } } } });
  const open = () => openTodayChecklist(client, {
    userId, date: planDate,
    request: (url, init) => handler(new Request(`http://localhost${url}`, init)),
  });
  const readNews = () => readDailyTechNews(client, { userId, date: planDate });
  return { send, open, readNews, modelCalls, requests, saves };
}

test("the next day skips completed extras and assigns the first unfinished extra through the normal queue", async () => {
  const planDate = "2026-12-27";
  const { open, requests } = harness({ planDate, completed: [html, documentStructure], stories: [] });
  const { plan } = await open();
  assert.equal(plan.plan_date, planDate);
  assert.equal(plan.tasks.find(({ slot }) => slot === "full-stack").task.topicId, attributes);
  assert.ok(requests.every(([path]) => !path.includes("extras")));

  const afterCompletingForms = harness({ planDate, completed: [html, documentStructure, attributes, forms], stories: [] });
  const next = await afterCompletingForms.open();
  assert.equal(next.plan.tasks.find(({ slot }) => slot === "full-stack").task.topicId, inputTypes);
});

test("signed-in progress advances ordered slots and the preview resolves titles and links without writes", async () => {
  const { send, modelCalls, requests } = harness({
    fullStackPath: path, activeSteps: path,
    completed: [html, dsa, ai, "unrelated-completion"],
    model: (input) => ({ ...pickFirst(input), "tech-news": another.id }),
  });
  const response = await send();
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.date, date);
  assert.deepEqual(body.tasks.map(({ slot, task }) => [slot, task.id]), [
    ["full-stack", forms], ["dsa", nextDsa], ["ai-lesson", nextAi], ["tech-news", another.id],
  ]);
  assert.equal(body.tasks[0].task.title, "Forms");
  assert.deepEqual(body.tasks[3].task, another);
  assert.equal(modelCalls.length, 1);
  assert.deepEqual(modelCalls[0].progress["full-stack"], { completed: 1, total: 3 });
  assert.deepEqual(modelCalls[0].candidates["tech-news"], [
    { id: fresh.id, title: fresh.title }, { id: another.id, title: another.title },
  ]);
  assert.doesNotMatch(JSON.stringify(modelCalls), /signed-in-account|unrelated-completion|https?:/);
  assert.ok(requests.every(([, method]) => method === "GET"));
});

test("first open generates a checklist and news together, and same-day refresh keeps both", async () => {
  const completed = [];
  const { open, readNews, modelCalls, requests, saves } = harness({ completed });
  const first = await open();
  assert.deepEqual(first.plan.tasks.map(({ task }) => task.id), [html, dsa, ai]);
  assert.equal(first.plan.news_omitted, false);
  assert.deepEqual(await readNews(), { story: fresh, is_read: false });
  assert.deepEqual(saves, [{ tasks: first.plan.tasks, story: fresh }]);

  completed.push(html);
  const refreshed = await open();
  assert.deepEqual(refreshed.plan, first.plan);
  assert.ok(refreshed.completed.has(completionKey(first.plan.tasks[0])));
  assert.deepEqual(await readNews(), { story: fresh, is_read: false });
  assert.equal(modelCalls.length, 1);
  assert.equal(requests.filter(([pathname]) => pathname === "/auth/v1/user").length, 1);
  assert.equal(saves.length, 1);
});

test("the agent reads completion pages before assigning the last unchecked DSA topic", async () => {
  const completed = [...trackTopics.dsa];
  const last = completed.pop();
  const { send, requests } = harness({ completed });
  const response = await send();
  assert.equal(response.status, 200);
  assert.equal((await response.json()).tasks.find(({ slot }) => slot === "dsa").task.topicId, last);
  assert.ok(requests.filter(([pathname]) => pathname === "/rest/v1/topic_completions").length > 2);

  completed.push(last);
  const finished = await send();
  assert.equal(finished.status, 200);
  assert.ok(!(await finished.json()).tasks.some(({ slot }) => slot === "dsa"));
});

test("a successful feed with no eligible news saves three tasks and stays fixed when the feed changes", async () => {
  let stories = [old];
  let feedLoads = 0;
  const { open, readNews, modelCalls, saves } = harness({
    loadStories: () => {
      feedLoads++;
      return stories;
    },
  });
  const first = await open();
  assert.deepEqual(Object.keys(modelCalls[0].candidates), ["full-stack", "dsa", "ai-lesson"]);
  assert.deepEqual(first.plan.tasks.map(({ task }) => task.id), [html, dsa, ai]);
  assert.equal(first.plan.news_omitted, true);
  assert.deepEqual(saves, [{ tasks: first.plan.tasks, story: null }]);
  assert.equal(await readNews(), null);

  stories = [fresh];
  const refreshed = await open();
  assert.deepEqual(refreshed.plan, first.plan);
  assert.equal(await readNews(), null);
  assert.equal(feedLoads, 1);
  assert.equal(modelCalls.length, 1);
  assert.equal(saves.length, 1);
});

test("an existing saved day preserves legacy tasks and already-read news", async () => {
  const savedPlan = {
    plan_date: date,
    tasks: [
      { slot: "full-stack", task: { id: contactForm, topicId: contactForm, title: "Build a Contact Form with Native Validation" }, required: true },
      { slot: "ai-lesson", task: { id: ai, topicId: ai, title: "What Is Artificial Intelligence?" }, required: true },
      {
        slot: "dsa",
        task: { id: dsa, topicId: dsa, title: "Variables and Constants", theory: "Legacy theory text." },
        required: true,
      },
    ],
  };
  const { open, send, readNews, modelCalls, saves } = harness({
    savedPlan, savedStory: old, completed: [dsa, html, documentStructure, forms, inputTypes, labels, nativeValidation, contactForm],
  });
  const checklist = await open();
  assert.deepEqual(checklist.plan, savedPlan);
  assert.ok(checklist.completed.has(completionKey(savedPlan.tasks[0])));
  assert.ok(checklist.completed.has(completionKey(savedPlan.tasks[2])));
  const response = await send({ pathname: "/api/today-plan" });
  assert.deepEqual(await response.json(), { plan: savedPlan });
  assert.deepEqual(await readNews(), { story: old, is_read: true });
  assert.equal(modelCalls.length, 0);
  assert.equal(saves.length, 0);
});

test("racing requests display the same saved checklist and news despite different selections", async () => {
  const bothSelecting = Promise.withResolvers();
  let attempts = 0;
  const { open, readNews, saves } = harness({
    async model(input) {
      const storyIndex = attempts++;
      if (attempts === 2) bothSelecting.resolve();
      await bothSelecting.promise;
      return { ...pickFirst(input), "tech-news": input.candidates["tech-news"][storyIndex].id };
    },
  });
  const [first, second] = await Promise.all([open(), open()]);
  assert.deepEqual(first.plan, second.plan);
  assert.equal(saves.length, 2);
  assert.notEqual(saves[0].story.id, saves[1].story.id);
  assert.deepEqual(await readNews(), { story: saves[0].story, is_read: false });
});

test("concurrent opens on a day without news return the same complete three-task plan", async () => {
  const bothSelecting = Promise.withResolvers();
  let attempts = 0;
  const { open, readNews, saves } = harness({
    stories: [],
    async model(input) {
      assert.deepEqual(Object.keys(input.candidates), ["full-stack", "dsa", "ai-lesson"]);
      if (++attempts === 2) bothSelecting.resolve();
      await bothSelecting.promise;
      return pickFirst(input);
    },
  });
  const [first, second] = await Promise.all([open(), open()]);
  assert.deepEqual(first.plan, second.plan);
  assert.equal(first.plan.news_omitted, true);
  assert.deepEqual(first.plan.tasks.map(({ slot }) => slot), ["full-stack", "dsa", "ai-lesson"]);
  assert.deepEqual(saves.map(({ story }) => story), [null, null]);
  assert.equal(await readNews(), null);
});

test("a feed failure is an error and does not save a day without news", async () => {
  const { send, modelCalls, saves } = harness({
    loadStories() { throw new Error("Feed unavailable"); },
  });
  const response = await send({ pathname: "/api/today-plan" });
  assert.equal(response.status, 502);
  assert.equal((await response.json()).error, "TASK_SELECTION_UNAVAILABLE");
  assert.equal(modelCalls.length, 0);
  assert.equal(saves.length, 0);
});

test("a failed model call is retryable and leaves tasks and news untouched", async () => {
  let available = false;
  const { open, readNews, saves } = harness({
    model(input) {
      if (!available) throw new Error("Provider unavailable");
      return pickFirst(input);
    },
  });
  await assert.rejects(open(), /Could not create/);
  assert.equal(saves.length, 0);
  assert.equal(await readNews(), null);
  available = true;
  assert.equal((await open()).plan.tasks.length, 3);
  assert.deepEqual(await readNews(), { story: fresh, is_read: false });
});

test("a failed transaction reports a retryable error without exposing a partial day", async () => {
  const { open, readNews, saves } = harness({ saveFails: true });
  await assert.rejects(open(), /Could not create/);
  assert.equal(saves.length, 1);
  assert.equal(await readNews(), null);
});

for (const { name, completed, id, title } of [
  { name: "a fresh account", completed: [], id: html, title: "Introduction to HTML" },
  {
    name: "an account with an unfinished prerequisite",
    completed: [html, documentStructure, attributes, inputTypes],
    id: forms,
    title: "Forms",
  },
  {
    name: "an account with the prior gap completed",
    completed: [html, documentStructure, attributes, forms, inputTypes],
    id: labels,
    title: "Labels",
  },
  {
    name: "an account ready for the practice exercise",
    completed: [html, documentStructure, attributes, forms, inputTypes, labels, formSubmission, nativeValidation],
    id: contactForm,
    title: "Build a Contact Form with Native Validation",
  },
]) {
  test(`the default Full-Stack path offers the next eligible step for ${name}`, async () => {
    const { send, modelCalls } = harness({ completed });
    const response = await send();
    assert.equal(response.status, 200);
    assert.deepEqual(modelCalls[0].candidates["full-stack"], [{ id, title }]);
    const { tasks } = await response.json();
    assert.deepEqual(tasks.find(({ slot }) => slot === "full-stack").task, { id, topicId: id, title });
  });
}

test("the roadmap maps all Full-Stack modules and starts with the audited contact form prerequisites", () => {
  const coreModules = defaultFullStackPath.units.flatMap(({ modules }) => modules);
  const optionalModules = defaultFullStackPath.optionalModules.map(({ moduleId }) => moduleId);
  const allModules = [...new Set([...coreModules, ...optionalModules])];
  const curriculum = subjects.find(({ id }) => id === "full-stack-development").topics;
  assert.deepEqual(allModules.sort(), curriculum.map(({ id }) => id).sort());
  const unitIds = new Set(defaultFullStackPath.units.map(({ id }) => id));
  assert.ok(defaultFullStackPath.optionalModules.every(({ afterUnit }) => unitIds.has(afterUnit)));
  assert.deepEqual(defaultFullStackSteps.slice(0, contactMilestone.length), contactMilestone);
});

test("a fresh Today progresses through all nine steps and keeps the saved plan on refresh after checking each one", async () => {
  const completed = [];
  for (const [index, { topicId }] of contactMilestone.entries()) {
    const { open, modelCalls, saves } = harness({ planDate: `2026-12-0${index + 1}`, completed, stories: [] });
    const { plan } = await open();
    const entry = plan.tasks.find(({ slot }) => slot === "full-stack");
    assert.equal(entry.task.topicId, topicId);
    assert.deepEqual(modelCalls[0].candidates["full-stack"].map(({ id }) => id), [topicId]);
    completed.push(topicId);
    const refreshed = await open();
    assert.deepEqual(refreshed.plan, plan);
    assert.ok(refreshed.completed.has(completionKey(entry)));
    assert.equal(modelCalls.length, 1);
    assert.equal(saves.length, 1);
  }
});

test("a gap in the starter takes priority even with an old exercise checkmark", async () => {
  const completed = [html, documentStructure, forms, inputTypes, labels, nativeValidation, contactForm];
  for (const expected of [attributes, formSubmission]) {
    const { open } = harness({ completed });
    const { plan } = await open();
    assert.equal(plan.tasks.find(({ slot }) => slot === "full-stack").task.topicId, expected);
    completed.push(expected);
  }
});

test("a paused milestone leaves DSA, AI and news active and the saved day fixed after approval", async () => {
  const activeSteps = [];
  const { open, modelCalls, requests, send } = harness({ completed: finishedStarter, activeSteps });
  const first = await open();
  assert.deepEqual(first.plan.tasks.map(({ slot }) => slot), ["dsa", "ai-lesson"]);
  assert.deepEqual(Object.keys(modelCalls[0].candidates), ["dsa", "ai-lesson", "tech-news"]);
  activeSteps.push(...serverDraft.steps);
  assert.deepEqual((await open()).plan, first.plan);
  assert.deepEqual(await (await send({ pathname: "/api/today-plan" })).json(), { plan: first.plan });
  assert.equal(requests.filter(([url]) => url.endsWith("/read_full_stack_milestone")).length, 1);
  assert.equal(modelCalls.length, 1);
});

test("the approved server milestone follows its own order and existing checkmarks through Functions", async () => {
  assert.equal(serverIds.length, 10);
  assert.ok(serverDraft.steps.at(-1).prerequisites.includes("fullstack-javascript-fundamentals-concept-functions"));
  for (const [i, expected] of serverIds.entries()) {
    const completed = [...finishedStarter, ...serverIds.slice(0, i)];
    if (i === 5) completed.push(...serverIds.slice(6, 9));
    const { open, modelCalls } = harness({ completed, activeSteps: serverDraft.steps });
    const { plan } = await open();
    assert.equal(plan.tasks[0].task.topicId, expected);
    assert.deepEqual(modelCalls[0].candidates["full-stack"].map(({ id }) => id), [expected]);
    assert.deepEqual((await open()).plan, plan);
    assert.equal(modelCalls.length, 1);
  }
});

test("a milestone load error, unknown ID or blocked first step never pauses or skips ahead", async () => {
  for (const activeSteps of [null, [{ topicId: "fullstack-unknown", prerequisites: [] }], [path[1], path[0]]]) {
    const { send, saves, modelCalls } = harness({ activeSteps });
    const response = await send({ pathname: "/api/today-plan" });
    assert.equal(response.status, activeSteps ? 503 : 502);
    assert.deepEqual(saves, []);
    assert.deepEqual(modelCalls, []);
  }
});

test("the PostgreSQL unit offers its missing DBMS prerequisite before a later eligible topic", async () => {
  const earlier = defaultFullStackSteps.slice(0, defaultFullStackSteps.findIndex(({ topicId }) => topicId === relationalModel))
    .map(({ topicId }) => topicId);
  const blocked = harness({ activeSteps: defaultFullStackSteps, completed: [...earlier, keys] });
  const checklist = await blocked.open();
  assert.deepEqual(blocked.modelCalls[0].candidates["full-stack"].map(({ id }) => id), [relationalModel]);
  assert.equal(checklist.plan.tasks.find(({ slot }) => slot === "full-stack").task.topicId, relationalModel);
  assert.equal(blocked.saves[0].tasks.find(({ slot }) => slot === "full-stack").task.topicId, relationalModel);

  const eligible = harness({ activeSteps: defaultFullStackSteps, completed: [...earlier, keys, relationalModel] });
  assert.equal((await eligible.open()).plan.tasks.find(({ slot }) => slot === "full-stack").task.topicId, tablesAndColumns);
});

test("an unfinished prerequisite in an earlier unit prevents skipping to a later unit", async () => {
  const css = "fullstack-css-concept-introduction-to-css";
  const git = "fullstack-git-and-github-concept-version-control-fundamentals";
  const fullStackPath = { units: [
    { id: "html", steps: [{ topicId: html, prerequisites: [] }] },
    { id: "css", steps: [{ topicId: css, prerequisites: [html] }] },
    { id: "git", steps: [{ topicId: git, prerequisites: [] }] },
  ] };
  const { open, modelCalls } = harness({ fullStackPath, activeSteps: fullStackPath.units.flatMap(({ steps }) => steps) });
  await open();
  assert.deepEqual(modelCalls[0].candidates["full-stack"].map(({ id }) => id), [html]);
});

test("an invented ID triggers one retry and a valid second selection succeeds", async () => {
  const { send, modelCalls } = harness({
    model: (input) => input.retry ? JSON.stringify(pickFirst(input)) : { ...pickFirst(input), dsa: "invented" },
  });
  assert.equal((await send()).status, 200);
  assert.deepEqual(modelCalls.map(({ retry }) => retry), [false, true]);
});

test("a real Full-Stack ID with an unmet prerequisite is ineligible even when the model repeats it", async () => {
  const { send, modelCalls, requests } = harness({
    fullStackPath: path, activeSteps: path,
    completed: [html],
    model: (input) => ({ ...pickFirst(input), "full-stack": formSubmission }),
  });
  const response = await send();
  assert.equal(response.status, 502);
  assert.equal((await response.json()).error, "INVALID_MODEL_SELECTION");
  assert.deepEqual(modelCalls.map(({ candidates }) => candidates["full-stack"].map(({ id }) => id)), [[forms], [forms]]);
  assert.ok(!requests.some(([path, method]) => path.includes("daily_plans") || method !== "GET"));
});

for (const [name, model] of [
  ["a choice from the wrong slot", (input) => ({ ...pickFirst(input), dsa: ai })],
  ["a DSA concept from a later unit", (input) => ({ ...pickFirst(input), dsa: "dsa-arrays-concept-array-fundamentals" })],
  ["omitting the eligible news slot", () => ({ "full-stack": html, dsa, "ai-lesson": ai })],
  ["an extra field", (input) => ({ ...pickFirst(input), title: "Injected title" })],
  ["malformed JSON", () => '{"dsa":'],
  ["a non-object response", () => []],
]) {
  test(`the server rejects ${name} after exactly two attempts`, async () => {
    const { send, modelCalls } = harness({ model });
    const response = await send();
    assert.equal(response.status, 502);
    assert.equal((await response.json()).error, "INVALID_MODEL_SELECTION");
    assert.equal(modelCalls.length, 2);
  });
}

for (const [name, answer] of [
  ["a missing learning slot", { "full-stack": html, dsa }],
  ["news in place of a learning slot", { "full-stack": html, dsa, "tech-news": old.id }],
  ["a fourth slot when news is unavailable", { "full-stack": html, dsa, "ai-lesson": ai, "tech-news": old.id }],
]) {
  test(`the three-task plan rejects ${name} without saving`, async () => {
    const { send, modelCalls, saves } = harness({ stories: [], model: () => answer });
    const response = await send({ pathname: "/api/today-plan" });
    assert.equal(response.status, 502);
    assert.equal((await response.json()).error, "INVALID_MODEL_SELECTION");
    assert.equal(modelCalls.length, 2);
    assert.equal(saves.length, 0);
  });
}

for (const finished of [
  ["full-stack"], ["dsa"], ["ai-lesson"],
  ["full-stack", "dsa"], ["full-stack", "ai-lesson"], ["dsa", "ai-lesson"],
]) {
  test(`Today assigns the remaining tasks after completing ${finished.join(" and ")}`, async () => {
    const includeNews = finished.length === 1;
    const { open, modelCalls, saves } = harness({
      completed: finished.flatMap((slot) => trackTopics[slot]),
      stories: includeNews ? [fresh] : [],
    });
    const remaining = learningSlots.filter((slot) => !finished.includes(slot));
    const first = await open();
    assert.deepEqual(first.plan.tasks.map(({ slot }) => slot), remaining);
    assert.equal(first.plan.news_omitted, !includeNews);
    assert.deepEqual(Object.keys(modelCalls[0].candidates), includeNews ? [...remaining, "tech-news"] : remaining);
    assert.deepEqual(saves, [{ tasks: first.plan.tasks, story: includeNews ? fresh : null }]);
    assert.deepEqual((await open()).plan, first.plan);
    assert.equal(modelCalls.length, 1);
    assert.equal(saves.length, 1);
  });
}

test("a required Full-Stack prerequisite still needs its checkmark after the main topics are finished", async () => {
  const { open, modelCalls } = harness({
    activeSteps: defaultFullStackSteps,
    completed: allLearningTopics.filter((id) => id !== relationalModel),
    stories: [],
  });
  const { plan } = await open();
  assert.deepEqual(plan.tasks.map(({ slot, task }) => [slot, task.id]), [["full-stack", relationalModel]]);
  assert.equal(modelCalls.length, 1);
});

test("a news-only day reopens the same article without another model call", async () => {
  let feedLoads = 0;
  const { open, readNews, modelCalls, saves } = harness({
    completed: allLearningTopics,
    loadStories: () => { feedLoads++; return [fresh]; },
  });
  const first = await open();
  assert.deepEqual(first.plan.tasks, []);
  assert.equal(first.plan.news_omitted, false);
  assert.deepEqual(Object.keys(modelCalls[0].candidates), ["tech-news"]);
  assert.deepEqual(await readNews(), { story: fresh, is_read: false });
  assert.deepEqual((await open()).plan, first.plan);
  assert.deepEqual(saves, [{ tasks: [], story: fresh }]);
  assert.equal(modelCalls.length, 1);
  assert.equal(feedLoads, 1);
});

test("an empty day is saved without a model call and ignores later arrivals on refresh", async () => {
  let stories = [];
  let feedLoads = 0;
  const { open, readNews, modelCalls, saves } = harness({
    completed: allLearningTopics,
    loadStories: () => { feedLoads++; return stories; },
  });
  const first = await open();
  assert.deepEqual(first.plan.tasks, []);
  assert.equal(first.plan.news_omitted, true);
  assert.deepEqual(first.completed, new Set());
  stories = [fresh];
  assert.deepEqual((await open()).plan, first.plan);
  assert.equal(await readNews(), null);
  assert.deepEqual(saves, [{ tasks: [], story: null }]);
  assert.equal(modelCalls.length, 0);
  assert.equal(feedLoads, 1);
});

test("blocked or unconfigured DSA is never treated as finished", async () => {
  const blocked = [
    { order: 2, prerequisites: [1], topicIds: [nextDsa] },
    { order: 1, prerequisites: [], topicIds: [dsa] },
  ];
  for (const dsaRoadmap of [blocked, []]) {
    const { send, modelCalls, saves } = harness({ dsaRoadmap });
    const response = await send({ pathname: "/api/today-plan" });
    assert.equal(response.status, 409);
    assert.deepEqual(await response.json(), {
      error: "MISSING_CANDIDATES",
      message: "Some daily slots have no eligible task.",
      details: { slots: ["dsa"] },
    });
    assert.equal(modelCalls.length, 0);
    assert.equal(saves.length, 0);
  }
});

test("the model cannot restore a finished learning slot", async () => {
  const { send, modelCalls, saves } = harness({
    completed: trackTopics["ai-lesson"],
    model: (input) => ({ ...pickFirst(input), "ai-lesson": ai }),
  });
  const response = await send({ pathname: "/api/today-plan" });
  assert.equal(response.status, 502);
  assert.equal((await response.json()).error, "INVALID_MODEL_SELECTION");
  assert.equal(modelCalls.length, 2);
  assert.equal(saves.length, 0);
});

test("the server reports missing and invalid Full-Stack path configuration", async () => {
  for (const [fullStackPath, code] of [
    [null, "FULL_STACK_PATH_MISSING"],
    [[{ topicId: html }], "FULL_STACK_PATH_INVALID"],
    [[{ topicId: "fullstack-html-concept-missing", prerequisites: [] }], "FULL_STACK_PATH_INVALID"],
    [[{ topicId: dsa, prerequisites: [] }], "FULL_STACK_PATH_INVALID"],
    [[{ topicId: html, prerequisites: [forms] }, ...path.slice(1)], "FULL_STACK_PATH_INVALID"],
    [[path[0], path[0]], "FULL_STACK_PATH_INVALID"],
    [[path[0], { topicId: forms, prerequisites: [forms] }], "FULL_STACK_PATH_INVALID"],
    [[path[0], { topicId: relationalModel, prerequisites: [], prerequisiteOnly: true }], "FULL_STACK_PATH_INVALID"],
    [[path[0], { topicId: forms, prerequisites: [relationalModel] }], "FULL_STACK_PATH_INVALID"],
    [{ units: [{ id: "html", steps: [path[0]] }, { id: "html", steps: [path[1]] }] }, "FULL_STACK_PATH_INVALID"],
  ]) {
    const { send, modelCalls, requests } = harness({ fullStackPath });
    const response = await send();
    assert.equal(response.status, 503);
    assert.equal((await response.json()).error, code);
    assert.equal(modelCalls.length, 0);
    assert.deepEqual(requests, [["/auth/v1/user", "GET"]]);
  }
});

test("an existing news assignment is the only news candidate even after it was read", async () => {
  const { send, modelCalls } = harness({ savedStory: old });
  const response = await send();
  assert.equal(response.status, 200);
  assert.deepEqual(modelCalls[0].candidates["tech-news"], [{ id: old.id, title: old.title }]);
});

test("invalid sessions and client-supplied identity are rejected before reading progress", async () => {
  const { send, modelCalls, requests } = harness();
  assert.equal((await send({ accessToken: "bad-token" })).status, 401);
  assert.equal((await send({ body: { date, userId: "other-user" } })).status, 400);
  assert.equal((await send({ body: { date: "2026-02-31" } })).status, 400);
  assert.equal(modelCalls.length, 0);
  assert.deepEqual(requests, [["/auth/v1/user", "GET"]]);
});

test("the provider requests an exact JSON schema with eligible IDs as per-slot enums", async () => {
  const candidates = { dsa: [{ id: dsa, title: "Variables and Constants" }] };
  const progress = { dsa: { completed: 0, total: 782 } };
  const model = createTaskSelectionModel({
    endpoint: "https://model.example.test/chat/completions",
    model: "test-model",
    apiKey: "server-key",
    request: async (url, init) => {
      assert.equal(url, "https://model.example.test/chat/completions");
      assert.equal(init.headers.Authorization, "Bearer server-key");
      const body = JSON.parse(init.body);
      assert.equal(body.model, "test-model");
      assert.deepEqual(body.response_format.json_schema.schema, {
        type: "object", properties: { dsa: { type: "string", enum: [dsa] } },
        required: ["dsa"], additionalProperties: false,
      });
      assert.equal(body.response_format.json_schema.strict, true);
      assert.deepEqual(JSON.parse(body.messages[1].content), { candidates, progress });
      return Response.json({ choices: [{ finish_reason: "stop", message: { content: JSON.stringify({ dsa }) } }] });
    },
  });
  assert.deepEqual(JSON.parse(await model({ candidates, progress })), { dsa });
});

test("Today assigns the first eligible project task on the React starter track", async () => {
  const steps = defaultFullStackPath.units.find(({ id }) => id === "react-starter").steps.slice(0, 2);
  for (const [index, { topicId }] of steps.entries()) {
    const { open } = harness({ activeSteps: steps, completed: steps.slice(0, index).map((step) => step.topicId) });
    const { plan } = await open();
    assert.equal(plan.tasks.find(({ slot }) => slot === "full-stack").task.topicId, topicId);
  }
});
