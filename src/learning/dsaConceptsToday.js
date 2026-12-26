import units from "../../data/dsa-practice-roadmap.json" with { type: "json" };
import { findRoadmapTopic } from "../../data/roadmapTopics.js";
import { loadAiConceptsToday } from "./aiConceptsToday.js";
import { loadTodayChecklist } from "./todayChecklistStore.js";

export function selectDsaTopic(roadmap, completed) {
  const finishedUnits = new Set();
  for (const { order, prerequisites, topicIds } of roadmap) {
    const topicId = topicIds.find((id) => !completed.has(id));
    if (topicId) {
      return prerequisites.every((required) => finishedUnits.has(required))
        ? { topicId }
        : { blocked: true };
    }
    finishedUnits.add(order);
  }
  return { complete: true };
}

async function loadDsaCompletions(client, userId) {
  const completed = new Set();
  let after;
  while (true) {
    let query = client.from("topic_completions")
      .select("topic_id")
      .eq("user_id", userId)
      .like("topic_id", "dsa-%")
      .order("topic_id")
      .limit(500);
    if (after !== undefined) query = query.gt("topic_id", after);
    const { data, error } = await query;
    if (error) throw error;
    if (data.length === 0) return completed;
    for (const { topic_id } of data) completed.add(topic_id);
    after = data.at(-1).topic_id;
  }
}

export async function loadStudyToday(client, { userId, date }) {
  const checklist = await loadAiConceptsToday(client, { userId, date });
  if (checklist?.plan.tasks.some(({ slot }) => slot === "dsa")) return { checklist };

  try {
    const { topicId, blocked, complete } = selectDsaTopic(units, await loadDsaCompletions(client, userId));
    if (complete) return { checklist, dsaComplete: true };
    if (blocked) return { checklist, dsaUnavailable: true };
    const { title } = findRoadmapTopic(topicId);
    const entry = { slot: "dsa", task: { id: topicId, topicId, title }, required: true };

    const { error } = await client.rpc("save_daily_dsa_concept", {
      p_plan_date: date,
      p_entry: entry,
    });
    if (error) throw error;

    const saved = await loadTodayChecklist(client, { userId, date });
    if (!saved?.plan.tasks.some(({ slot }) => slot === "dsa")) {
      throw new Error("Could not reopen the saved DSA concept.");
    }
    return { checklist: saved };
  } catch {
    return { checklist, dsaUnavailable: true };
  }
}
