import { buildDailyCandidates } from "../server/taskSelection.js";
import { latestExtrasComplete, requiredChecklistComplete } from "../src/learning/dailyFullStackExtras.js";
import { fetchTechStories } from "../src/learning/techNewsFeed.js";
import { completionKey } from "../src/learning/todayChecklistStore.js";
import { validateMilestones } from "./milestones.js";

// Simulate a fresh, previously unseen article through the app's feed filters.
export function sampleNews() {
  const hit = {
    title: "How browsers cache HTTP responses",
    url: "https://example.com/browser-cache",
    created_at: "2026-12-25T12:00:00Z",
    points: 30,
  };
  return fetchTechStories({
    now: new Date("2026-12-26T12:00:00Z"),
    request: async () => ({ ok: true, json: async () => ({ hits: [hit] }) }),
  });
}

function activeMilestone(milestones, completed) {
  validateMilestones(milestones);
  for (const milestone of milestones) {
    if (!milestone.approved) return { status: "paused", steps: [] };
    if (milestone.steps.some(({ topicId }) => !completed.has(topicId))) {
      return { status: "active", steps: milestone.steps };
    }
  }
  return { status: "complete", steps: [] };
}

// Supply only eligible, unseen stories. The sample has at most one choice per slot.
export function previewToday({ milestones, completed, news = [] }) {
  const { status, steps } = activeMilestone(milestones, completed);
  const fullStackTopic = steps.find(({ topicId }) => !completed.has(topicId))?.topicId;
  const candidates = buildDailyCandidates({ fullStackTopic, completed, news });
  const tasks = Object.entries(candidates).map(([slot, [task]]) => ({ slot, task, required: true }));
  return { status, tasks };
}

export function simulateCompletedDay(milestones, completed, news = []) {
  const today = previewToday({ milestones, completed, news });
  const checked = new Set(completed);
  for (const { task } of today.tasks) if (task.topicId) checked.add(task.topicId);
  return { ...today, milestones, completed: checked, newsRead: true };
}

// Use the original day's tasks, even after checking them moves the roadmap forward.
export function previewFetchMore({ milestones, completed, tasks, newsRead = false, batches = [] }) {
  const { status, steps } = activeMilestone(milestones, completed);
  const required = tasks.filter(({ slot }) => slot !== "tech-news");
  const checklist = {
    plan: { tasks: required, news_omitted: required.length === tasks.length },
    completed: new Set(required.filter(({ task }) => completed.has(task.topicId)).map(completionKey)),
  };
  if (!requiredChecklistComplete(checklist, newsRead ? "read" : "unread")) {
    return { status: "finish Today first", ids: [] };
  }

  const extras = batches.flatMap((batch, batchStart) =>
    batch.map((topicId) => ({ topicId, batchStart, completed: completed.has(topicId) })));
  if (!latestExtrasComplete(extras)) return { status: "finish the current batch first", ids: [] };

  // Mirror the ordered loop in 20261226000010 within the active fixture.
  // A suggested topic never satisfies another prerequisite in the same fetch.
  const assigned = new Set([...required.map(({ task }) => task.topicId ?? task.id), ...batches.flat()]);
  const ids = [];
  for (const { topicId, prerequisites, prerequisiteOnly } of steps) {
    if (prerequisiteOnly || completed.has(topicId) || assigned.has(topicId)) continue;
    if (!prerequisites.every((id) => completed.has(id))) break;
    ids.push(topicId);
    if (ids.length === 4) break;
  }
  return { status, ids };
}
