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
