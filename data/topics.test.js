import assert from "node:assert/strict";
import test from "node:test";
import curriculum from "./curriculum.json" with { type: "json" };
import dsa from "./dsa.json" with { type: "json" };
import prompts from "./prompts.json" with { type: "json" };
import tracks from "./tracks.json" with { type: "json" };
import {
  formatLocalDate,
  learningPrompt,
  promptTemplateId,
  isMilestone,
  localDay,
  readyToStudy,
  roadmap,
  roadmapDate,
  trackTitles,
} from "./topics.js";

import {
  dailyTime,
  estimates,
  forecast,
  loggedTime,
  setMinutes,
  toggleTimer,
} from "./scheduler.js";

const byId = (rows) => new Map(rows.map((row) => [row.id, row]));
const topics = byId(curriculum.topics);
const tasks = byId(curriculum.tasks);
const blocks = byId(curriculum.blocks);
const templates = byId(prompts.prompts);
const problems = byId(dsa.problems);
const attempts = byId(dsa.initialAttempts);
const { items } = roadmap(new Set());
const initial = tracks.firstPassDays.flatMap((day) => [
  ...day.fullstack,
  ...day.dsaConceptIds,
  day.dsaAttemptId,
  ...day.ai,
  ...day.complementary,
]);

test("the data registries, advisory blocks and four queues resolve exactly once", () => {
  assert.equal(topics.size, curriculum.topicCount);
  assert.equal(tasks.size, curriculum.tasks.length);
  assert.equal(blocks.size, curriculum.blocks.length);
  assert.equal(templates.size, prompts.prompts.length);
  const domains = byId(curriculum.domains);
  assert.equal(domains.size, curriculum.domainCount);
  for (const topic of topics.values()) {
    assert.ok(topic.title && topic.promptTopic);
    assert.ok(!topic.domainId || domains.has(topic.domainId));
    const block = blocks.get(topic.blockId);
    assert.ok(block.topicIds.includes(topic.id));
    assert.deepEqual(topic.prerequisites, block.prerequisiteBlockIds);
    for (const id of topic.prerequisites) assert.ok(blocks.has(id));
  }
  const ids = [...topics.keys()].sort();
  assert.deepEqual(curriculum.blocks.flatMap((b) => b.topicIds).sort(), ids);
  assert.deepEqual(tracks.dailyTracks.flatMap((t) => t.queueTopicIds).sort(), ids);
  assert.ok(items.every((item) => trackTitles[item.track]));
  for (const track of tracks.dailyTracks) {
    assert.equal(trackTitles[track.id], track.title);
    track.queueTopicIds.forEach((id, index) => {
      assert.equal(topics.get(id).track, track.id);
      assert.equal(topics.get(id).trackOrder, index + 1);
    });
    const actual = items.filter((row) => row.track === track.id && topics.has(row.id));
    assert.deepEqual(
      actual.map((row) => row.id),
      track.queueTopicIds,
    );
    if (track.id === "dsa") assert.deepEqual(dsa.conceptTopicIds, track.queueTopicIds);
  }
});

test("the entire day plan is followed before continuation, including every task and attempt", () => {
  assert.equal(tracks.firstPassDays.length, 216);
  assert.equal(attempts.size, dsa.initialAttemptCount);
  assert.equal(problems.size, dsa.problemCount);
  assert.equal(new Set(items.map((item) => item.id)).size, items.length);
  assert.equal(items.length, topics.size + tasks.size + attempts.size);
  assert.deepEqual(
    items.slice(0, initial.length).map((item) => item.id),
    initial,
  );
  assert.deepEqual(
    items
      .slice(0, initial.length)
      .filter((item) => topics.has(item.id))
      .map((item) => item.id),
    curriculum.topics.filter((topic) => topic.firstPass).map((topic) => topic.id),
  );
  for (const [index, day] of tracks.firstPassDays.entries()) {
    assert.equal(day.day, index + 1);
    for (const id of [
      ...day.fullstack,
      ...day.dsaConceptIds,
      ...day.ai,
      ...day.complementary,
    ]) {
      assert.equal((topics.get(id) ?? tasks.get(id)).scheduledDay, day.day);
    }
    const attempt = attempts.get(day.dsaAttemptId);
    const problem = problems.get(attempt.problemId);
    assert.equal(attempt.day, day.day);
    assert.deepEqual(attempt.prepTopicIds, day.dsaConceptIds);
    assert.equal(problem.promptId, attempt.promptId);
    for (const id of problem.prepTopicIds) assert.ok(topics.has(id));
    if (attempt.type === "new") assert.equal(problem.firstDay, day.day);
  }
  assert.equal(items.filter((item) => item.type === "review").length, 86);
});

test("all nine templates render their assigned depth and preserve the lesson content", () => {
  const targets = {
    L1: "Awareness — Recognize the concept and explain its relevance.",
    L2: "Familiarity — Understand its purpose, applications, and basic limitations.",
    L3: "Understanding — Explain its working mechanism and reason through examples.",
    L4: "Proficiency — Apply the concept independently and handle practical problems.",
    L5: "Mastery — Implement, debug, evaluate alternatives, and justify engineering trade-offs independently.",
  };
  const used = new Set();
  for (const item of items) {
    const promptId = promptTemplateId(item);
    used.add(promptId);
    const template = templates.get(promptId);
    const prompt = learningPrompt(item, new Set());
    const depth = item.problemId ? "problem-solving practice" : targets[item.depth];
    assert.ok(depth, item.id);
    assert.ok(prompt.includes(`Target depth: ${depth}\n`));
    assert.ok(prompt.includes(item.title), item.id);
    assert.doesNotMatch(prompt.replace(/^Topic:.*$/m, ""), /\bL[1-5]\b/);
    if (!item.problemId) {
      for (const id of item.prepTopicIds ?? [])
        assert.ok(prompt.includes(topics.get(id).title));
    }
    for (const field of template.placeholders) assert.ok(!prompt.includes(field));
    for (const line of template.template.split("\n")) {
      if (line.includes("[") || line.startsWith("Target depth:")) continue;
      for (const text of line.split(/\bL[1-5](?:\/L[1-5])?\b/)) {
        assert.ok(prompt.includes(text));
      }
    }
  }
  assert.equal(used.size, templates.size);
  const topic = topics.get("AE-01-191");
  assert.match(learningPrompt(topic, new Set(["AI-01-001"])), /Not yet confirmed/);
  assert.ok(
    learningPrompt(topic, new Set(["GAP-001"])).includes(topics.get("GAP-001").title),
  );
  assert.match(learningPrompt(tasks.get("LAB-001"), new Set()), /Not provided/);
  assert.match(
    learningPrompt(tasks.get("LAB-001"), new Set(), "my [TOPIC]"),
    /my \[TOPIC\]/,
  );

  const systemDesign = topics.get("AE-07-001");
  assert.equal(promptTemplateId(systemDesign), "T09");
  const systemDesignPrompt = learningPrompt(systemDesign, new Set());
  assert.match(systemDesignPrompt, /Subject: System design/);
  assert.match(
    systemDesignPrompt,
    /Topic: High-level Design — System design interview and real-world workflow — Problem framing/,
  );
  assert.doesNotMatch(systemDesignPrompt, /High-level Design — High-level Design/);

  const dsaConcept = topics.get(dsa.conceptTopicIds[0]);
  const dsaProblem = items.find((item) => item.problemId);
  assert.equal(promptTemplateId(dsaConcept), "T06");
  assert.equal(promptTemplateId(dsaProblem), "T06");
  assert.doesNotMatch(learningPrompt(dsaProblem, new Set()), /Prep concepts:/);
});

test("inline depth references retain their teaching goals without changing inserted text", () => {
  const render = (id) =>
    learningPrompt(
      items.find((item) => promptTemplateId(item) === id),
      new Set(),
    );
  assert.match(
    render("T03"),
    /For the Understanding level, focus on a correct mental model/,
  );
  assert.match(
    render("T04"),
    /At the Proficiency level, also give me an independent exercise/,
  );
  assert.match(render("T05"), /At the Familiarity level, keep it conceptual and concise/);
  const numberedGoals =
    /Awareness — recognise, Familiarity — explain purpose, Understanding — trace and predict, Proficiency — apply independently, Mastery — diagnose failures and justify trade-offs/;
  assert.match(render("T07"), numberedGoals);
  assert.match(render("T08"), numberedGoals);
  assert.match(render("T09"), numberedGoals);

  const context = "At L1, check the L2 cache and [TOPIC].";
  assert.ok(learningPrompt(tasks.get("LAB-001"), new Set(), context).includes(context));
  assert.match(
    learningPrompt(topics.get("CS-03-042"), new Set()),
    /L1 cache; L2 cache; L3 cache/,
  );
});

test("recommendations advance independently and carry unfinished work across days", () => {
  const completed = new Set();
  const dates = {};
  const plan = (day) => roadmap(completed, new Set(), dates, day);
  const initial = plan(1);
  assert.equal(initial.objectives.fullstack.id, "LAB-001");
  assert.equal(initial.objectives.dsa.id, "GAP-009");
  assert.equal(initial.objectives.problem.id, "DSA-P001");
  assert.equal(initial.objectives.ai.id, "AI-01-001");
  assert.equal(initial.objectives.complementary.id, "CS-05-018");

  for (const id of ["LAB-001", "GAP-001", "GAP-002", "AI-01-001", "DSA-P001"]) {
    completed.add(id);
    dates[id] = 1;
  }
  const later = plan(1);
  assert.equal(later.objectives.fullstack.id, "AE-01-005");
  assert.equal(later.objectives.dsa, initial.objectives.dsa);
  assert.equal(later.objectives.ai, undefined);
  assert.equal(later.objectives.problem, undefined);
  assert.equal(later.aiDone.id, "AI-01-001");
  assert.equal(later.problemDone.id, "DSA-P001");
  const next = plan(4);
  assert.equal(next.objectives.dsa, initial.objectives.dsa);
  assert.equal(next.objectives.fullstack, later.objectives.fullstack);
  assert.equal(next.objectives.ai.id, "AI-01-002");
  assert.equal(next.objectives.problem.id, "DSA-P002");
  completed.delete("AI-01-001");
  assert.equal(plan(1).objectives.ai, initial.objectives.ai);
});

test("an earlier foundation suffices and deferred foundations never lock promoted topics", () => {
  const promoted = topics.get("AE-01-191");
  assert.equal(readyToStudy(promoted, new Set()), false);
  assert.equal(readyToStudy(promoted, new Set(["GAP-001"])), true);
  const waiting = topics.get("AE-03-001");
  const done = new Set(
    items
      .filter((i) => i.track === "complementary" && i.order < waiting.order)
      .map((i) => i.id),
  );
  assert.equal(readyToStudy(waiting, done), false);
  assert.notEqual(roadmap(done).objectives.complementary?.id, waiting.id);
  done.add(blocks.get("F05").topicIds[0]);
  assert.equal(readyToStudy(waiting, done), true);
});

test("DSA has one separate daily attempt, then missed or repeated practice", () => {
  const completed = new Set();
  const dates = {};
  const issued = new Set();
  for (const day of tracks.firstPassDays) {
    const plan = roadmap(completed, issued, dates, day.day);
    const attempt = plan.objectives.problem;
    assert.equal(attempt.id, day.dsaAttemptId);
    assert.equal(plan.objectives.fullstack.id, "LAB-001");
    if (attempt.type === "review") assert.ok(completed.has(attempt.problemId));
    completed.add(attempt.id);
    dates[attempt.id] = day.day;
  }
  assert.equal(roadmap(completed, issued, dates, 216).objectives.problem, undefined);
  const review = roadmap(completed, issued, dates, 217).objectives.problem;
  assert.equal(review.type, "review");
  assert.ok(problems.has(review.problemId));
  issued.add(review.id);
  assert.equal(roadmap(completed, issued, dates, 220).objectives.problem.id, review.id);
  completed.add(review.id);
  dates[review.id] = 220;
  assert.equal(roadmap(completed, issued, dates, 220).objectives.problem, undefined);
  assert.notEqual(roadmap(completed, issued, dates, 221).objectives.problem.id, review.id);
  completed.delete(review.id);
  assert.equal(roadmap(completed, issued, dates, 221).objectives.problem.id, review.id);
});

test("roadmap dates follow local calendar days across year, queue and leap day boundaries", () => {
  assert.equal(roadmapDate(1), "25.DEC.2026");
  assert.equal(roadmapDate(2), "26.DEC.2026");
  assert.equal(roadmapDate(8), "01.JAN.2027");
  assert.equal(roadmapDate(216), "28.JUL.2027");
  assert.equal(roadmapDate(217), "29.JUL.2027");
  assert.equal(roadmapDate(432), "29.FEB.2028");
  assert.equal(roadmapDate(433), "01.MAR.2028");
  assert.equal(formatLocalDate(new Date(2026, 11, 25, 23, 59)), roadmapDate(1));
});

test("day counts include completed items and update independently of other days", () => {
  const done = new Set(initial.slice(0, 3));
  const plan = roadmap(done);
  assert.deepEqual(plan.days.get(0), { number: 1, start: 0, done: 3, total: 9 });
  done.add(initial[9]);
  done.delete(initial[0]);
  const updated = roadmap(done);
  assert.equal(updated.days.get(0).done, 2);
  assert.equal(updated.days.get(9).done, 1);

  const finished = roadmap(new Set(items.map((item) => item.id)));
  assert.equal(finished.nextIndex, -1);
  let count = 0;
  for (const [index, day] of finished.days) {
    assert.equal(index, count);
    assert.equal(day.done, day.total);
    count += day.total;
  }
  assert.equal(count, finished.items.length);
});

const blank = { logs: {}, completedOn: {}, timer: null };
test("timers switch tracks, split at midnight, and never complete topics", () => {
  const time = new Date(2026, 11, 25, 23, 55).getTime();
  assert.equal(localDay(new Date(time)), 1);
  const running = toggleTimer(blank, "fullstack", time);
  const restored = JSON.parse(JSON.stringify(running));
  const switched = toggleTimer(restored, "dsa", time + 600000);
  const logs = loggedTime(switched, time + 660000);
  assert.deepEqual(logs[1], { fullstack: 300 });
  assert.deepEqual(logs[2], { fullstack: 300, dsa: 60 });
  const paused = toggleTimer(switched, "dsa", time + 660000);
  assert.equal(paused.timer, null);
  assert.deepEqual(loggedTime(paused, time + 3600000), logs);
  const edited = setMinutes(paused, "ai", 30, time + 660000);
  assert.deepEqual(edited.logs[2], { fullstack: 300, dsa: 60, ai: 1800 });
  assert.equal(forecast(new Set(), edited, 2).done, 0);
  assert.deepEqual(dailyTime({ fullstack: 7200, complementary: 1200 }), {
    actual: 8400,
    credited: 75,
  });
  assert.deepEqual(dailyTime({ fullstack: 5400, dsa: 1500, ai: 1200 }), {
    actual: 8100,
    credited: 120,
  });
});

test("forecasts respond to depth, completion, track pace and missed days", () => {
  const base = forecast(new Set(), blank, 1);
  const baseline = { day: 1, finish: base.finish };
  assert.equal(base.remaining, curriculum.topicCount);
  assert.equal(base.gained, 0);
  assert.ok(base.jobFinish < base.finish);
  assert.ok(base.byTrack.ai.days >= 2926);
  assert.ok(base.byTrack.dsa.days >= 216);
  for (let n = 1; n < 5; n++) {
    assert.ok(estimates["L" + n] < estimates["L" + (n + 1)]);
  }
  const logs = {};
  for (let day = 1; day <= 12; day++) {
    logs[day] = { fullstack: 150 * 60, dsa: 50 * 60, ai: 40 * 60, complementary: 30 * 60 };
  }
  const faster = forecast(new Set(), { ...blank, logs, baseline }, 12);
  assert.ok(faster.gained > 0);
  assert.ok(faster.days < base.days);
  assert.ok(faster.jobFinish < base.jobFinish);
  assert.equal(faster.byTrack.ai.days, 2926);
  assert.equal(faster.byTrack.fullstack.total, 1800);
  assert.ok(forecast(new Set(), { ...blank, baseline }, 12).gained < 0);

  const ids = new Set(["AI-01-001"]);
  const withWork = forecast(ids, { logs, baseline, completedOn: { "AI-01-001": 12 } }, 12);
  assert.equal(withWork.done, 1);
  assert.equal(withWork.byTrack.ai.days, 2926);
  assert.ok(withWork.byTrack.ai.costs.L1 > estimates.L1);
  assert.equal(withWork.byTrack.ai.costs.L5, estimates.L5);
  assert.equal(withWork.byTrack.fullstack.days, faster.byTrack.fullstack.days);
});

test("job readiness finishes with required job-first work, separate from curriculum completion", () => {
  const milestones = items.filter(isMilestone);
  assert.ok(milestones.some((i) => i.id === "LAB-068"));
  assert.ok(
    milestones.every((i) => i.track !== "complementary" && i.stage !== "continuation"),
  );
  const done = new Set(milestones.map((i) => i.id));
  const result = forecast(done, blank, 1);
  assert.equal(result.jobDays, 0);
  assert.ok(result.days > 0);
  const completed = forecast(new Set(items.map((i) => i.id)), blank, 10);
  assert.equal(completed.days, 0);
  assert.equal(completed.remaining, 0);
  assert.equal(completed.minutes, 0);
});

test("even a fast DSA pace cannot forecast more than one attempted problem per day", () => {
  const done = new Set(items.filter((item) => !item.problemId).map((item) => item.id));
  const logs = { 1: { dsa: 600 * 60 } };
  const stats = forecast(done, { ...blank, logs }, 1);
  assert.equal(stats.byTrack.dsa.days, dsa.initialAttemptCount);
  assert.equal(stats.byTrack.dsa.remaining, 0);
  done.add("DSA-P001");
  const study = { logs, completedOn: { "DSA-P001": 1 } };
  assert.equal(forecast(done, study, 1).byTrack.dsa.days, dsa.initialAttemptCount);
  assert.equal(forecast(done, study, 2).byTrack.dsa.days, dsa.initialAttemptCount - 1);
});
