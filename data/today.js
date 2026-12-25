import { readyToStudy } from "./topics.js";

// New items per day. Change these to study more or less.
export const quotas = {
  fullstack: 3,
  dsa: 1,
  problem: 1,
  ai: 1,
  complementary: 1,
};

const slot = (item) => (item.problemId ? "problem" : item.track);

// The list is picked once per day. Unfinished items carry over and count
// towards the quota, so missed days never pile up.
export function todayIds(saved, plan, completed, day) {
  if (saved?.day === day) return saved.ids;
  const byId = new Map(plan.items.map((item) => [item.id, item]));
  const picked = (saved?.ids ?? []).filter(
    (id) => byId.has(id) && !completed.has(id),
  );
  const chosen = new Set(picked);
  const room = { ...quotas };
  for (const id of picked) room[slot(byId.get(id))]--;

  const problem = plan.objectives.problem;
  if (problem && room.problem > 0 && !chosen.has(problem.id))
    picked.push(problem.id);
  for (const item of plan.items) {
    const key = slot(item);
    if (key === "problem" || room[key] <= 0 || chosen.has(item.id)) continue;
    if (completed.has(item.id) || !readyToStudy(item, completed)) continue;
    picked.push(item.id);
    room[key]--;
  }
  return picked;
}

export function streak(completedOn, day) {
  const days = new Set(Object.values(completedOn));
  let current = days.has(day) ? day : day - 1;
  let count = 0;
  while (days.has(current--)) count++;
  return count;
}
