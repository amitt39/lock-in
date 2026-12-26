const fields = "target_role,primary_goal,target_date";

function goalFromRow(row) {
  return { targetRole: row.target_role, primaryGoal: row.primary_goal, targetDate: row.target_date };
}

// Read afresh for each milestone review. Only the editor supplies unsaved suggestions.
// targetDate is a calendar date for planning, independent of the viewer's time zone.
export async function readLearningGoal(client, userId) {
  const { data, error } = await client.from("learning_goals")
    .select(fields).eq("user_id", userId).maybeSingle();
  if (error) throw error;
  return data === null ? null : goalFromRow(data);
}

export async function saveLearningGoal(client, userId, { targetRole, primaryGoal, targetDate }) {
  if (!targetRole.trim() || !primaryGoal.trim()) throw new TypeError("Enter a target role and primary goal.");
  const { data, error } = await client.from("learning_goals").upsert({
    user_id: userId,
    target_role: targetRole.trim(),
    primary_goal: primaryGoal.trim(),
    target_date: targetDate || null,
  }, { onConflict: "user_id" }).select(fields).single();
  if (error) throw error;
  return goalFromRow(data);
}
