export function localPlanDate(now = new Date()) {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

export async function readDailyPlan(client, userId, date) {
  const { data, error } = await client
    .from("daily_plans")
    .select("plan_date,tasks,news_omitted")
    .eq("user_id", userId)
    .eq("plan_date", date)
    .maybeSingle();

  if (error) throw error;
  return data;
}

export async function getOrCreateDailyPlan(
  client,
  { userId, date = localPlanDate(), buildChecklist },
) {
  const existing = await readDailyPlan(client, userId, date);
  if (existing) return existing;

  const tasks = await buildChecklist();
  if (tasks === null) return null;
  const { error } = await client.from("daily_plans").upsert(
    { user_id: userId, plan_date: date, tasks },
    { onConflict: "user_id,plan_date", ignoreDuplicates: true },
  );

  if (error) throw error;

  // Read the persisted plan in case another tab created it first.
  const saved = await readDailyPlan(client, userId, date);
  if (!saved) throw new Error("The daily plan could not be read after saving.");
  return saved;
}
