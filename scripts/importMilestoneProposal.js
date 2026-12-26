import serverDraft from "./fixtures/http-server.json" with { type: "json" };
import { milestoneFixtures, validateMilestones } from "./milestones.js";

// Only loaded by the local development view. Preserve the reviewed edges, including
// Functions, instead of reconstructing this exercise from the live selection path.
export async function importServerProposal(client, draft = serverDraft) {
  if (!["localhost", "127.0.0.1", "[::1]"].includes(new URL(client.supabaseUrl).hostname)) {
    throw new Error("Use a local Supabase test account.");
  }
  const [contactForm] = milestoneFixtures();
  validateMilestones([contactForm, draft]);
  if (draft.approved !== false || draft.id !== serverDraft.id ||
      draft.predecessors.length !== 1 || draft.predecessors[0] !== contactForm.id ||
      draft.completionExercise !== serverDraft.completionExercise ||
      !draft.steps.at(-1).prerequisites.includes("fullstack-javascript-fundamentals-concept-functions")) {
    throw new Error("Expected the pending server proposal with Functions as a direct prerequisite.");
  }

  const { data, error } = await client.rpc("import_milestone_proposal", { p_draft: draft }).single();
  if (error) throw error;
  return data;
}
