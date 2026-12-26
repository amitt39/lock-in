import { readDailyPlan } from "./dailyPlanStore.js";
import { loadTodayChecklist } from "./todayChecklistStore.js";

export async function openTodayChecklist(client, { userId, date, request = fetch }) {
  let savedPlan = await readDailyPlan(client, userId, date);
  if (!savedPlan) {
    const { data, error } = await client.auth.getSession();
    const session = data?.session;
    if (error || !session?.access_token || session.user?.id !== userId) {
      throw new Error("Sign in to load today's checklist.");
    }
    const response = await request("/api/today-plan", {
      method: "POST",
      headers: { Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ date }),
      redirect: "error",
    });
    if (!response.ok) throw new Error("Could not create today's checklist.");
    ({ plan: savedPlan } = await response.json());
    if (savedPlan?.plan_date !== date || !Array.isArray(savedPlan.tasks)) {
      throw new Error("Could not reopen today's checklist.");
    }
  }

  return loadTodayChecklist(client, { userId, date, savedPlan });
}
