const learningDayStartHour = 4;

export function localCalendarDate(now = new Date()) {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

export function localPlanDate(now = new Date(), startHour = learningDayStartHour) {
  if (now.getHours() >= startHour) return localCalendarDate(now);
  return localCalendarDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 12));
}

export function nextLearningDayStart(now = new Date()) {
  const dayOffset = now.getHours() >= learningDayStartHour ? 1 : 0;
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + dayOffset, learningDayStartHour);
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
