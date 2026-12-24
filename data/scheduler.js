import { curriculumItems, isMilestone, localDay, trackTitles } from "./topics.js";

export const goals = { fullstack: 75, dsa: 25, ai: 20, complementary: 0 };
export const minimum = Object.values(goals).reduce((sum, value) => sum + value, 0);
const tracks = Object.keys(trackTitles);
export const estimates = { L1: 5, L2: 10, L3: 20, L4: 40, L5: 75, lab: 75, problem: 15 };

function category(item) {
  if (item.problemId) return "problem";
  return item.kind === "lab" ? "lab" : item.depth;
}

// Store only user activity, in seconds by local day and track. A running timer
// is one timestamp, so a reload or a delayed browser tick cannot lose time.
export function loggedTime({ logs, timer }, now) {
  if (!timer || now <= timer.start) return logs;
  const result = { ...logs };
  let start = timer.start;
  while (start < now) {
    const date = new Date(start);
    const day = localDay(date);
    const end = Math.min(now, date.setHours(24, 0, 0, 0));
    const row = result[day] ?? {};
    result[day] = {
      ...row,
      [timer.track]: (row[timer.track] ?? 0) + (end - start) / 1000,
    };
    start = end;
  }
  return result;
}

export function toggleTimer(study, track, now) {
  return {
    ...study,
    logs: loggedTime(study, now),
    timer: study.timer?.track === track ? null : { track, start: now },
  };
}

export function setMinutes(study, track, minutes, now) {
  const day = localDay(new Date(now));
  const logs = loggedTime(study, now);
  return {
    ...study,
    logs: { ...logs, [day]: { ...logs[day], [track]: minutes * 60 } },
    timer: study.timer && { ...study.timer, start: now },
  };
}

export function dailyTime(seconds = {}) {
  let actual = 0;
  let credited = 0;
  for (const track of tracks) {
    const time = seconds[track] ?? 0;
    actual += time;
    credited += Math.min(time, goals[track] * 60);
  }
  return { actual, credited: Math.floor(credited / 60) };
}

function workload() {
  return { counts: {}, slots: 0, last: null };
}

function record(work, item, done, date) {
  if (done) {
    if (date != null) work.last = Math.max(work.last ?? date, date);
    return;
  }
  const key = category(item);
  work.counts[key] = (work.counts[key] ?? 0) + 1;
  if (item.problemId || item.track === "ai") work.slots++;
}

// Allocate a day's logged minutes across its completions by estimated effort.
// Learn each depth separately. Ten provisional samples soften early outliers.
function measurePace(track, stats, logs, start, today) {
  const goal = goals[track];
  const priorDays = 3;
  let budget = goal * priorDays;
  const spent = {};
  const units = {};
  let carry = 0;
  for (let day = start; day <= today; day++) {
    const minutes = (logs[day]?.[track] ?? 0) / 60;
    const work = stats.history[day] ?? [];
    // Don't extrapolate a missed day while today is still in progress.
    budget += day === today ? Math.max(minutes, goal) : minutes;
    carry += minutes;
    if (!work.length || !carry) continue;
    const weight = work.reduce((sum, key) => sum + estimates[key], 0);
    for (const key of work) {
      spent[key] = (spent[key] ?? 0) + (carry * estimates[key]) / weight;
      units[key] = (units[key] ?? 0) + 1;
    }
    carry = 0;
  }
  const costs = { ...estimates };
  for (const key of Object.keys(units)) {
    const prior = estimates[key];
    const average = (prior * 10 + spent[key]) / (10 + units[key]);
    costs[key] = Math.max(prior / 2, Math.min(prior * 2, average));
  }
  return { pace: budget / (priorDays + today - start + 1), costs };
}

function remainingMinutes(work, costs) {
  return Object.entries(work.counts).reduce((sum, [key, n]) => sum + costs[key] * n, 0);
}

function estimate(work, stats, today, practice) {
  const { costs, pace } = stats;
  let minutes = remainingMinutes(work, costs);
  if (!minutes) return { minutes: 0, days: 0, finish: work.last };
  const slots = work.slots + Number(stats.slotUsed);
  const occupied = Math.min(pace, stats.today);
  let days = Math.max(slots, Math.ceil((minutes + occupied) / pace));
  if (practice) {
    // Continue one review per study day while concepts remain. Preserve
    // concept time even when a missed week lowers the daily average.
    const conceptMinutes = minutes - work.slots * costs.problem;
    const available = Math.max(pace * 0.4, pace - costs.problem);
    const conceptDays = Math.ceil(
      (conceptMinutes + Math.min(available, Math.max(0, occupied - costs.problem))) /
        available,
    );
    days = Math.max(days, conceptDays);
    minutes += Math.max(0, days - slots) * Math.min(costs.problem, pace - available);
  }
  return { minutes, days, finish: today + days - 1 };
}

// Optional reading uses observed extra time. Once a core queue finishes, its
// budget can be used for remaining reading, without assuming a daily extra.
function flexibleDays(minutes, pace, core) {
  let elapsed = 0;
  for (const track of core.toSorted((a, b) => a.days - b.days)) {
    const available = (track.days - elapsed) * pace;
    if (pace && minutes <= available) return elapsed + Math.ceil(minutes / pace);
    minutes -= available;
    elapsed = track.days;
    pace += track.pace;
  }
  return elapsed + Math.ceil(minutes / pace);
}

export function forecast(completed, study, today) {
  const start = Math.max(today - 27, Math.min(today, study.baseline?.day ?? today));
  const byTrack = {};
  for (const track of tracks) {
    byTrack[track] = {
      done: 0,
      remaining: 0,
      total: 0,
      history: {},
      slotUsed: false,
      today: (study.logs[today]?.[track] ?? 0) / 60,
      work: workload(),
      job: workload(),
    };
  }

  for (const log of Object.values(study.logs)) {
    for (const track of tracks) {
      const minutes = (log[track] ?? 0) / 60;
      byTrack[track].total += minutes;
    }
  }

  for (const item of curriculumItems) {
    const stats = byTrack[item.track];
    const done = completed.has(item.id);
    const date = study.completedOn[item.id];
    // Counts are for curriculum topics. Labs and attempts still cost time.
    if (!item.kind && !item.problemId) {
      if (done) stats.done++;
      else stats.remaining++;
    }
    record(stats.work, item, done, date);
    if (isMilestone(item)) record(stats.job, item, done, date);
    if (!done || date == null) continue;
    if (date >= start && date <= today) (stats.history[date] ??= []).push(category(item));
    if (date === today && (item.problemId || item.track === "ai")) stats.slotUsed = true;
  }

  // Recurring reviews are practice, never new curriculum or extra milestones.
  for (const [id, day] of Object.entries(study.completedOn)) {
    if (!id.startsWith("repeat:") || !completed.has(id)) continue;
    if (day === today) byTrack.dsa.slotUsed = true;
    if (day >= start && day <= today) (byTrack.dsa.history[day] ??= []).push("problem");
  }

  const core = [];
  const totals = { done: 0, remaining: 0, minutes: 0, total: 0 };
  for (const track of tracks) {
    const stats = byTrack[track];
    Object.assign(stats, measurePace(track, stats, study.logs, start, today));
    if (goals[track]) {
      Object.assign(stats, estimate(stats.work, stats, today, track === "dsa"));
      stats.job = estimate(stats.job, stats, today, track === "dsa");
      core.push(stats);
    }
    totals.done += stats.done;
    totals.remaining += stats.remaining;
    totals.total += stats.total;
  }
  const flex = byTrack.complementary;
  flex.minutes = remainingMinutes(flex.work, flex.costs);
  flex.days = flex.minutes ? flexibleDays(flex.minutes, flex.pace, core) : 0;
  flex.finish = flex.days ? today + flex.days - 1 : flex.work.last;

  const all = Object.values(byTrack);
  totals.minutes = all.reduce((sum, row) => sum + row.minutes, 0);
  const days = Math.max(...all.map((row) => row.days));
  const initial = study.baseline?.day ?? today;
  const finish = Math.max(...all.map((row) => row.finish ?? initial));
  const jobFinish = Math.max(...core.map((row) => row.job.finish ?? initial));
  return {
    ...totals,
    days,
    finish,
    jobFinish,
    byTrack,
    jobDays: Math.max(...core.map((row) => row.job.days)),
    gained: (study.baseline?.finish ?? finish) - finish,
  };
}
