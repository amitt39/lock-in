import dsaUnits from "../data/dsa-practice-roadmap.json" with { type: "json" };
import defaultFullStackPath from "../data/full-stack-learning-path.json" with { type: "json" };
import { findRoadmapTopic } from "../data/roadmapTopics.js";
import subjects from "../data/subjects.js";
import { aiConceptTopicIds, selectAiConcept } from "../src/learning/aiConceptsToday.js";
import { readDailyTechNewsChoices } from "../src/learning/dailyTechNews.js";
import { selectDsaTopic } from "../src/learning/dsaConceptsToday.js";
import { techStoryUrl } from "../src/learning/techNewsFeed.js";

const fullStackSubject = subjects.find(({ id }) => id === "full-stack-development");
const fullStackTopicIds = new Set(fullStackIds(fullStackSubject));
const sharedFullStackPrerequisites = new Set(defaultFullStackPath.units
  .flatMap(({ steps }) => steps)
  .filter(({ prerequisiteOnly }) => prerequisiteOnly)
  .map(({ topicId }) => topicId));

export class TaskSelectionError extends Error {
  constructor(code, message, details) {
    super(message);
    this.code = code;
    this.details = details;
  }
}

function fullStackIds(node) {
  if (node.topics?.length) return node.topics.flatMap(fullStackIds);
  return node.recurrence === "daily" ? [] : [node.id];
}

function validateFullStackPath(path) {
  if (path == null || (Array.isArray(path) && path.length === 0)) {
    throw new TaskSelectionError(
      "FULL_STACK_PATH_MISSING",
      "Full-Stack needs an ordered path of existing topic IDs with explicit prerequisites.",
    );
  }
  const steps = Array.isArray(path) ? path : readFullStackUnits(path.units);
  if (!steps?.length) throw invalidFullStackPath("Full-Stack requires ordered steps or units with steps.");

  const byId = new Map();
  const referenced = new Set();
  for (const step of steps) {
    const { topicId, prerequisites, prerequisiteOnly } = step ?? {};
    const shared = prerequisiteOnly === true && sharedFullStackPrerequisites.has(topicId);
    const topic = findRoadmapTopic(topicId);
    if ((!fullStackTopicIds.has(topicId) && !shared) || !topic || topic.recurrence === "daily" ||
      byId.has(topicId) || !Array.isArray(prerequisites) ||
      new Set(prerequisites).size !== prerequisites.length || prerequisites.some((id) => !byId.has(id)) ||
      (prerequisiteOnly !== undefined && typeof prerequisiteOnly !== "boolean")) {
      throw invalidFullStackPath("Each step must use a unique curriculum topic and list only earlier prerequisites.");
    }
    byId.set(topicId, { topicId, prerequisites, prerequisiteOnly });
    for (const id of prerequisites) referenced.add(id);
  }
  for (const step of byId.values()) {
    if (step.prerequisiteOnly && !referenced.has(step.topicId)) {
      throw invalidFullStackPath("Every prerequisite-only topic must lead to a required Full-Stack step.");
    }
  }
  return byId;
}

function invalidFullStackPath(message) {
  return new TaskSelectionError("FULL_STACK_PATH_INVALID", message);
}

function readFullStackUnits(units) {
  if (!Array.isArray(units)) return null;
  const ids = new Set();
  for (const unit of units) {
    if (typeof unit?.id !== "string" || !unit.id.trim() || ids.has(unit.id) ||
      !Array.isArray(unit.steps) || !unit.steps.length) {
      throw invalidFullStackPath("Each Full-Stack unit needs a unique ID and at least one step.");
    }
    ids.add(unit.id);
  }
  return units.flatMap(({ steps }) => steps);
}

function selectFullStackTopic(byId, completed) {
  const unfinished = [...byId.values()].filter(({ topicId }) => !completed.has(topicId));
  let step = unfinished.find(({ prerequisiteOnly }) => !prerequisiteOnly) ?? unfinished[0];
  while (step) {
    const prerequisite = step.prerequisites.find((id) => !completed.has(id));
    if (!prerequisite) return step.topicId;
    step = byId.get(prerequisite);
  }
  return null;
}

async function readCompletedIds(client, userId) {
  const completed = new Set();
  let cursor;
  while (true) {
    let query = client.from("topic_completions").select("topic_id")
      .eq("user_id", userId).order("topic_id").limit(500);
    if (cursor !== undefined) query = query.gt("topic_id", cursor);
    const { data, error } = await query;
    if (error) throw error;
    if (data.length === 0) return completed;
    for (const { topic_id } of data) completed.add(topic_id);
    cursor = data.at(-1).topic_id;
  }
}

function roadmapTask(topicId) {
  const { title, url } = findRoadmapTopic(topicId);
  return { id: topicId, topicId, title, ...(url ? { url } : {}) };
}

function newsTask(story) {
  const url = techStoryUrl(story?.url);
  if (!url || typeof story.id !== "string" || !/^article-[A-Za-z0-9_-]+$/.test(story.id) || story.id.length > 512 ||
    typeof story.title !== "string" || !story.title.trim()) return [];
  const metadata = Object.fromEntries(
    ["source", "relevance", "publishedAt", "summary"]
      .filter((key) => typeof story[key] === "string")
      .map((key) => [key, story[key]]),
  );
  return [{ id: story.id, title: story.title.trim().slice(0, 250), url, ...metadata }];
}

function validateSelection(raw, candidates) {
  const slots = Object.keys(candidates);
  let selection;
  try {
    selection = typeof raw === "string" ? JSON.parse(raw) : raw;
  } catch {
    return null;
  }
  if (!selection || typeof selection !== "object" || Array.isArray(selection) ||
    Object.keys(selection).length !== slots.length) return null;

  const tasks = [];
  for (const slot of slots) {
    if (!Object.hasOwn(selection, slot) || typeof selection[slot] !== "string") return null;
    // The slot's candidate list is the server's eligibility check, including all prerequisites.
    const task = candidates[slot].find(({ id }) => id === selection[slot]);
    if (!task) return null;
    tasks.push({ slot, task, required: true });
  }
  return tasks;
}

export async function selectDailyTasks({
  client, userId, date, fullStackPath = defaultFullStackPath, dsaRoadmap = dsaUnits, model, loadStories,
}) {
  const fullStackSteps = validateFullStackPath(fullStackPath);
  const [completed, news] = await Promise.all([
    readCompletedIds(client, userId),
    readDailyTechNewsChoices(client, { userId, date, loadStories }),
  ]);

  const fullStackTopic = selectFullStackTopic(fullStackSteps, completed);
  const dsaConfigured = dsaRoadmap?.length && dsaRoadmap.every(({ topicIds }) => topicIds?.length);
  const dsa = dsaConfigured ? selectDsaTopic(dsaRoadmap, completed) : { blocked: true };
  const ai = selectAiConcept(completed);
  const missing = [];
  if (!dsa.complete && !dsa.topicId) missing.push("dsa");
  if (aiConceptTopicIds.length === 0) missing.push("ai-lesson");
  if (missing.length) {
    throw new TaskSelectionError("MISSING_CANDIDATES", "Some daily slots have no eligible task.", { slots: missing });
  }

  const candidates = {};
  if (fullStackTopic) candidates["full-stack"] = [roadmapTask(fullStackTopic)];
  if (dsa.topicId) candidates.dsa = [roadmapTask(dsa.topicId)];
  if (ai) candidates["ai-lesson"] = [ai];
  const newsCandidates = news.flatMap(newsTask);
  if (newsCandidates.length) candidates["tech-news"] = newsCandidates;
  if (Object.keys(candidates).length === 0) return [];

  const modelCandidates = Object.fromEntries(Object.entries(candidates).map(([slot, choices]) => [
    slot, choices.map(({ id, title }) => ({ id, title })),
  ]));
  const progress = Object.fromEntries([
    ["full-stack", [...fullStackSteps.keys()]],
    ["dsa", dsaRoadmap.flatMap(({ topicIds }) => topicIds)],
    ["ai-lesson", aiConceptTopicIds],
  ].map(([slot, ids]) => [slot, { completed: ids.filter((id) => completed.has(id)).length, total: ids.length }]));

  for (let attempt = 0; attempt < 2; attempt++) {
    const raw = await model({ candidates: modelCandidates, progress, retry: attempt === 1 });
    const tasks = validateSelection(raw, candidates);
    if (tasks) return tasks;
  }
  throw new TaskSelectionError("INVALID_MODEL_SELECTION", "The model returned an invalid task selection twice.");
}
