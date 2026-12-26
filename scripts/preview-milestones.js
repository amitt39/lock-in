import { parseArgs } from "node:util";
import { findRoadmapTopic } from "../data/roadmapTopics.js";
import { milestoneFixtures, validateMilestones } from "./milestones.js";
import { previewFetchMore, sampleNews, simulateCompletedDay } from "./milestonePreview.js";

const slots = { "full-stack": "Full-Stack", dsa: "DSA", "ai-lesson": "AI Concepts", "tech-news": "Tech news" };
const title = (id) => findRoadmapTopic(id).title;

function batch({ ids, status }) {
  if (ids.length) return ids.map(title).join(" + ");
  if (status === "complete") return "none — both milestones complete";
  return status === "active" ? "none eligible" : status;
}

function showCase(label, milestones, completed, news) {
  const day = simulateCompletedDay(milestones, completed, news);
  const today = day.tasks.map(({ slot, task }) => `${slots[slot]} — ${task.title}`);
  if (day.status !== "active") today.unshift(`Full-Stack — ${day.status}`);
  console.log(`\n${label}`);
  console.log(`  Today       ${today.join(" | ")}`);

  const first = previewFetchMore(day);
  console.log(`  Fetch more  ${batch(first)}`);
  return { ...day, batches: [first.ids] };
}

async function main() {
  const { values } = parseArgs({ options: {
    through: { type: "string" },
    checked: { type: "string", multiple: true },
    "approve-successor": { type: "boolean" },
    "no-news": { type: "boolean" },
  } });
  const pending = milestoneFixtures();
  const approved = milestoneFixtures(true);
  validateMilestones(pending);
  const ids = pending.flatMap(({ steps }) => steps.map(({ topicId }) => topicId));
  const through = (n) => new Set(ids.slice(0, n));
  const news = values["no-news"] ? [] : await sampleNews();

  console.log("Local preview only — approval gates Full-Stack here. Production is unchanged.");
  for (const fixture of pending) {
    console.log(`\n${fixture.title} — ${fixture.outcome}`);
    console.log(`  Stop when all ${fixture.steps.length} steps are checked, including “${title(fixture.completionExercise)}”.`);
  }
  console.log("\nToday starts a new day. Fetch more assumes every Today task is then checked. News is simulated.");

  if (Object.keys(values).length) {
    const count = Number(values.through ?? 0);
    if (!Number.isInteger(count) || count < 0 || count > ids.length) throw new Error(`Use --through 0 to ${ids.length}`);
    const completed = through(count);
    for (const id of values.checked ?? []) {
      const topic = findRoadmapTopic(id);
      if (!topic || topic.recurrence === "daily") throw new Error(`Unknown checkmark in All topics — ${id}`);
      completed.add(id);
    }
    const allow = values["approve-successor"];
    showCase(`Custom sample — ${completed.size} checked, successor ${allow ? "approved" : "pending"}`,
      allow ? approved : pending, completed, news);
    return;
  }

  showCase("1. Contact form unfinished — first two steps checked", pending, through(2), news);
  showCase("2. Contact form complete — successor pending", pending, through(9), news);
  showCase("3. Successor approved — contact form and Client-Server Architecture checked", approved, through(10), news);
  const day = showCase("4. Successor approved — first seven steps checked", approved, through(7), news);
  console.log(`  Before checking the exercise → ${batch(previewFetchMore(day))}`);
  day.completed.add(pending[0].completionExercise);
  console.log(`  Later fetch after checking it → ${batch(previewFetchMore(day))}`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
