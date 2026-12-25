import curriculum from "./curriculum.json" with { type: "json" };
import dsa from "./dsa.json" with { type: "json" };
import prompts from "./prompts.json" with { type: "json" };
import tracks from "./tracks.json" with { type: "json" };

const ROADMAP_START_DATE = { year: 2026, month: 12, day: 25 };
const MONTH_ABBREVIATIONS = [
  "JAN",
  "FEB",
  "MAR",
  "APR",
  "MAY",
  "JUN",
  "JUL",
  "AUG",
  "SEP",
  "OCT",
  "NOV",
  "DEC",
];
export const trackTitles = Object.fromEntries(
  tracks.dailyTracks.map(({ id, title }) => [id, title]),
);

export function formatLocalDate(date) {
  const day = String(date.getDate()).padStart(2, "0");
  const month = MONTH_ABBREVIATIONS[date.getMonth()];
  const year = date.getFullYear();
  return `${day}.${month}.${year}`;
}

export function roadmapDate(number) {
  const { year, month, day } = ROADMAP_START_DATE;
  // Advance by calendar days so daylight saving changes never shift a date.
  return formatLocalDate(new Date(year, month - 1, day + number - 1));
}

export function localDay(date = new Date()) {
  // Compare local calendar dates, including days when the clocks change.
  const { year, month, day } = ROADMAP_START_DATE;
  const today = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return 1 + (today - Date.UTC(year, month - 1, day)) / 86_400_000;
}

function indexById(items) {
  return new Map(items.map((item) => [item.id, item]));
}

const topics = indexById(curriculum.topics);
const tasks = indexById(curriculum.tasks);
const blocks = indexById(curriculum.blocks);
const attempts = indexById(dsa.initialAttempts);
const problems = indexById(dsa.problems);
const templates = indexById(prompts.prompts);

export function promptTemplateId(item) {
  if (item.problemId || item.track === "dsa") return "T06";
  if (/\bsystem design\b/i.test(`${item.promptTopic ?? ""} ${item.title ?? ""}`)) {
    return "T09";
  }
  return item.promptId;
}

function promptSubject(item) {
  if (item.problemId) return item.title;
  if (item.kind) return `${item.title} — ${item.details}`;

  const parts = (item.promptTopic ?? item.title)
    .split("|")
    .map((part) => part.trim())
    .filter(Boolean);
  const subject = [];
  for (let part of parts) {
    let repeated = true;
    while (repeated && part) {
      repeated = subject.find(
        (category) => part === category || part.startsWith(`${category} — `),
      );
      if (part === repeated) {
        part = "";
      } else if (repeated) {
        part = part.slice(repeated.length + 3).trim();
      }
    }
    if (!part) continue;
    if (!subject.includes(part)) subject.push(part);
  }
  return subject.join(" — ");
}

function practice(attempt) {
  const problem = problems.get(attempt.problemId);
  const prep = attempt.prepTopicIds.length ? attempt.prepTopicIds : problem.prepTopicIds;
  return {
    id: attempt.id,
    title: problem.title,
    track: "dsa",
    type: attempt.type,
    problemId: problem.id,
    promptId: attempt.promptId,
    prepTopicIds: prep,
    scheduledDay: attempt.day,
  };
}

// The day plan supersedes the original block order, including promoted topics.
const firstPassDays = tracks.firstPassDays.map((day) => ({
  number: day.day,
  group: [
    ...day.fullstack.map((id) => topics.get(id) ?? tasks.get(id)),
    ...day.dsaConceptIds.map((id) => topics.get(id)),
    practice(attempts.get(day.dsaAttemptId)),
    ...day.ai.map((id) => topics.get(id)),
    ...day.complementary.map((id) => topics.get(id) ?? tasks.get(id)),
  ],
}));

const scheduled = new Set(
  firstPassDays.flatMap(({ group }) => group.map((item) => item.id)),
);
const queues = tracks.dailyTracks.map(({ queueTopicIds }) =>
  queueTopicIds.filter((id) => !scheduled.has(id)).map((id) => topics.get(id)),
);
const required = new Set(tracks.dailyTracks.filter((t) => t.required).map((t) => t.id));

// No additional verified problems are supplied. Rotate the original problems
// by their last scheduled attempt, never labelling a repeat as new practice.
const lastAttempt = new Map(dsa.initialAttempts.map((a) => [a.problemId, a.order]));
const rotation = [...problems.values()].sort(
  (a, b) => lastAttempt.get(a.id) - lastAttempt.get(b.id),
);

// Each turn draws one entry per available track.
const continuation = [];
for (let i = 0; queues.some((queue) => i < queue.length); i++) {
  const group = queues.map((queue) => queue[i]).filter(Boolean);
  const problem = rotation[i % rotation.length];
  const review = practice({
    id: `repeat:${group[0].id}:${problem.id}`,
    problemId: problem.id,
    promptId: problem.promptId,
    prepTopicIds: problem.prepTopicIds,
    type: "review",
    day: null,
  });
  const position = group.filter(
    (item) => item.track === "fullstack" || item.track === "dsa",
  ).length;
  continuation.push({ group, review, withReview: group.toSpliced(position, 0, review) });
}

// Reference groups keep the original roadmap and dates navigable. Recommendations
// below use the order within each track, independently of these boundaries.
export const curriculumItems = [
  ...firstPassDays.flatMap(({ group }) => group),
  ...continuation.flatMap(({ group }) => group),
];
const trackQueues = Object.fromEntries(
  tracks.dailyTracks.map(({ id }) => [
    id,
    curriculumItems.filter((item) => item.track === id && !item.problemId),
  ]),
);
const practiceQueue = curriculumItems.filter((item) => item.problemId);

export function isMilestone(item) {
  return (
    required.has(item.track) &&
    (item.stage === "job-first" ||
      item.kind === "lab" ||
      (!!item.problemId && item.scheduledDay != null))
  );
}

// A studied foundation is enough. A promoted topic must not depend on a
// deferred block that only appears later in the source order.
export function readyToStudy(item, completed) {
  return (item.prerequisites ?? []).every((blockId) => {
    const ids = blocks.get(blockId).topicIds;
    return (
      ids.some((id) => completed.has(id)) ||
      !ids.some((id) => topics.get(id).order < item.order)
    );
  });
}

export function roadmap(
  completed,
  assignedReviews = new Set(),
  completedOn = {},
  day = localDay(),
) {
  const pending = (item) => !completed.has(item.id);
  const doneToday = (item) => completedOn[item.id] === day && !pending(item);
  const aiDone = trackQueues.ai.find(doneToday);
  const problemDone =
    practiceQueue.find(doneToday) ??
    continuation.find(({ review }) => doneToday(review))?.review;
  const issued = (review) => assignedReviews.has(review.id) || completed.has(review.id);

  const objectives = {};
  const blocked = new Set();
  for (const [track, queue] of Object.entries(trackQueues)) {
    if (track === "ai" && aiDone) continue;
    objectives[track] = queue.find(
      (item) => pending(item) && readyToStudy(item, completed),
    );
    if (!objectives[track] && queue.some(pending)) blocked.add(track);
  }
  // A problem has its own slot, separate from DSA concept study. Keep missed
  // repeats on the queue even after another track has advanced past them.
  let repeat;
  if (!problemDone) {
    objectives.problem = practiceQueue.find(pending);
    if (!objectives.problem) {
      repeat = continuation.find(({ review }) => issued(review) && pending(review));
      if (!repeat && curriculumItems.some(pending)) {
        repeat = continuation.find(({ review }) => pending(review));
      }
      objectives.problem = repeat?.review;
    }
  }

  const items = [];
  const days = new Map();
  function addDay(number, group) {
    const start = items.length;
    const done = group.reduce((n, item) => n + Number(completed.has(item.id)), 0);
    days.set(start, { number, start, done, total: group.length });
    items.push(...group);
  }
  for (const day of firstPassDays) addDay(day.number, day.group);
  for (const [index, entry] of continuation.entries()) {
    const group = entry === repeat || issued(entry.review) ? entry.withReview : entry.group;
    addDay(tracks.initialScheduleDays + index + 1, group);
  }

  const today = new Set(
    Object.values(objectives)
      .filter(Boolean)
      .map((item) => item.id),
  );
  const core = [objectives.fullstack, objectives.dsa, objectives.problem, objectives.ai]
    .filter(Boolean)
    .map((item) => items.indexOf(item));
  const nextIndex = core.length
    ? Math.min(...core)
    : items.indexOf(objectives.complementary);
  const first = nextIndex < 0 ? items.length - 1 : nextIndex;
  // Independent tracks can be thousands of rows apart. Center a nearby group
  // or the first recommendation, never an unrelated point between tracks.
  const last = Math.max(first, ...core.filter((index) => index - first <= 8));
  return {
    items,
    days,
    objectives,
    blocked,
    today,
    nextIndex,
    first,
    last,
    aiDone,
    problemDone,
    reviewId: repeat?.review.id,
  };
}

const promptDepths = {
  L1: {
    label: "Awareness",
    description: "Recognize the concept and explain its relevance.",
  },
  L2: {
    label: "Familiarity",
    description: "Understand its purpose, applications, and basic limitations.",
  },
  L3: {
    label: "Understanding",
    description: "Explain its working mechanism and reason through examples.",
  },
  L4: {
    label: "Proficiency",
    description: "Apply the concept independently and handle practical problems.",
  },
  L5: {
    label: "Mastery",
    description:
      "Implement, debug, evaluate alternatives, and justify engineering trade-offs independently.",
  },
};

function renderDepths(template, item) {
  return (
    template
      .replace(/^Target depth: (?:(L[1-5])|\[[^\]\n]+\])$/m, (_, fixed) => {
        if (item.problemId) return "Target depth: problem-solving practice";
        const { label, description } = promptDepths[fixed ?? item.depth];
        return `Target depth: ${label} — ${description}`;
      })
      // Keep each template's instructions for individual and paired levels.
      .replace(/\b(For|[Aa]t) (L[1-5])(?:\/(L[1-5]))?\b,?/g, (_, prefix, code, other) => {
        const { label } = promptDepths[code];
        const levels = other ? `${label} or ${promptDepths[other].label}` : label;
        return `${prefix} the ${levels} level,`;
      })
      // The AI template lists a separate teaching goal after each code.
      .replace(/\bL[1-5]\b/g, (code) => `${promptDepths[code].label} —`)
  );
}

export function learningPrompt(item, completed, context = "") {
  const { template } = templates.get(promptTemplateId(item));
  const subject = promptSubject(item);

  const foundations = (item.prerequisites ?? [])
    .flatMap((block) => blocks.get(block).topicIds)
    .filter((id) => id !== item.id && completed.has(id))
    .map((id) => topics.get(id).title);

  // Insert data last so terms like "L1 cache" and bracketed user text stay intact.
  const fields = {
    "[TOPIC]": subject,
    "[PREREQUISITES]": foundations.join("; ") || "Not yet confirmed",
    "[CONTEXT]": context.trim() || "Not provided",
  };
  return renderDepths(template, item).replace(
    /\[(?:TOPIC|PREREQUISITES|CONTEXT)\]/g,
    (field) => fields[field],
  );
}
