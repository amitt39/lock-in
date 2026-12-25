import { findRoadmapTopic } from "../../data/roadmapTopics.js";
import { loadAiConceptsToday } from "./aiConceptsToday.js";
import { loadTodayChecklist } from "./todayChecklistStore.js";

const conceptNotes = [
  {
    id: "dsa-programming-fundamentals-concept-variables-and-constants",
    theory: "Keep values that change, such as a running count, in a variable. Keep values you never reassign, such as a score threshold, constant. For example, adding one to a counter on each match lets you return the final count.",
  },
  {
    id: "dsa-programming-fundamentals-concept-conditional-statements",
    theory: "Use a condition to choose an action based on the input. For example, a number is even when its remainder after division by two is zero. Check boundary values when a condition uses greater than or less than.",
  },
  {
    id: "dsa-programming-fundamentals-concept-loops-and-nested-loops",
    theory: "A loop repeats a step until its stopping condition is met. Use one loop for a single pass and a nested loop when each item must be paired with items from a second pass. Trace the starting point, stopping point, and update.",
  },
  {
    id: "dsa-programming-fundamentals-concept-functions-and-parameters",
    theory: "A parameter gives a function its input. A return value gives the caller the answer. For example, a function that accepts two numbers and returns the larger one can be tested with different inputs without changing its body.",
  },
  {
    id: "dsa-programming-fundamentals-concept-edge-cases-and-boundary-conditions",
    theory: "Check the smallest valid input, values at a threshold, and ties. If the problem permits an empty input, decide what result it should produce before writing the main loop.",
  },
  {
    id: "dsa-arrays-concept-array-fundamentals",
    theory: "An array stores items in order. Most problem platforms use zero-based indexing: in [4, 7, 2], the first item is at index 0 and the last is at index 2. Keep the value and its index separate.",
  },
  {
    id: "dsa-arrays-concept-array-traversal",
    theory: "Visit each element once and update only what the answer needs, such as a sum or count. Traversing [4, 7, 2] from left to right gives running totals of 4, 11, and 13. One pass over n elements takes O(n) time.",
  },
  {
    id: "dsa-arrays-concept-array-searching",
    theory: "In an unsorted array, scan from the beginning until you find the target or run out of elements. If the problem asks for the first match, return as soon as you find it. Define the expected result when the target is absent.",
  },
  {
    id: "dsa-arrays-pattern-tracking-minimum-and-maximum",
    theory: "For a nonempty array, start with its first value as your best candidate and replace it whenever you find a better one. Starting a maximum at zero would give the wrong answer for an array containing only negative numbers.",
  },
  {
    id: "dsa-arrays-pattern-in-place-array-modification",
    theory: "In-place algorithms change the existing array using only a small amount of extra storage. For example, you can move kept values toward the front with a separate write index. Make sure each write leaves unread values available.",
  },
];
const topicIds = conceptNotes.map(({ id }) => id);

async function findNextConcept(client, userId) {
  const { data, error } = await client.from("topic_completions")
    .select("topic_id")
    .eq("user_id", userId)
    .in("topic_id", topicIds);
  if (error) throw error;

  const completed = new Set(data.map(({ topic_id }) => topic_id));
  for (const { id, theory } of conceptNotes) {
    if (completed.has(id)) continue;
    const topic = findRoadmapTopic(id);
    if (topic) return { slot: "dsa", task: { id, topicId: id, title: topic.title, theory }, required: true };
  }
  return null;
}

export async function loadStudyToday(client, { userId, date }) {
  const checklist = await loadAiConceptsToday(client, { userId, date });
  if (checklist?.plan.tasks.some(({ slot }) => slot === "dsa")) return { checklist };

  try {
    const entry = await findNextConcept(client, userId);
    if (!entry) return { checklist, dsaComplete: true };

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
