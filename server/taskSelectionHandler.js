import { createClient } from "@supabase/supabase-js";
import { readDailyPlan } from "../src/learning/dailyPlanStore.js";

const selectionPath = "/api/task-selection";
const todayPlanPath = "/api/today-plan";
function response(body, status = 200, headers = {}) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

async function readDate(request) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  let length = 0;
  let body = "";
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      length += chunk.value.byteLength;
      if (length > 1024) {
        void reader.cancel().catch(() => {});
        return null;
      }
      body += decoder.decode(chunk.value, { stream: true });
    }
    const input = JSON.parse(body + decoder.decode());
    if (!input || Object.keys(input).length !== 1 || typeof input.date !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(input.date)) return null;
    const date = new Date(`${input.date}T00:00:00Z`);
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === input.date &&
      !input.date.startsWith("0000") ? input.date : null;
  } catch {
    return null;
  }
}

export function createTaskSelectionHandler({
  supabaseUrl, supabaseKey, requestBackend = fetch,
}) {
  return async (request) => {
    const { pathname } = new URL(request.url);
    if (pathname !== selectionPath && pathname !== todayPlanPath) return response({ error: "NOT_FOUND" }, 404);
    if (request.method !== "POST") return response({ error: "METHOD_NOT_ALLOWED" }, 405, { Allow: "POST" });

    const token = /^Bearer ([^\s,]+)$/i.exec(request.headers.get("Authorization") ?? "")?.[1];
    if (!token) return response({ error: "UNAUTHENTICATED" }, 401);
    const date = await readDate(request);
    if (!date) return response({ error: "INVALID_DATE", message: "Send a local calendar date as YYYY-MM-DD." }, 400);

    try {
      const client = createClient(supabaseUrl, supabaseKey, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
        global: { headers: { Authorization: `Bearer ${token}` }, fetch: requestBackend },
      });
      const { data, error } = await client.auth.getUser(token);
      if (error || !data.user?.id) return response({ error: "UNAUTHENTICATED" }, 401);

      const userId = data.user.id;
      if (pathname === selectionPath) {
        const { data: topics, error: selectionError } = await client.rpc("next_syllabus_topics");
        if (selectionError) throw selectionError;
        const tasks = topics.map(({ topic_id, title, track }) => ({
          slot: track, task: { id: topic_id, topicId: topic_id, title }, required: true,
        }));
        return response({ date, tasks });
      }
      const existing = await readDailyPlan(client, userId, date);
      if (existing) return response({ plan: existing });

      const { error: saveError } = await client.rpc("open_syllabus_day", { p_plan_date: date });
      if (saveError) throw saveError;
      const plan = await readDailyPlan(client, userId, date);
      if (!plan) throw new Error("Could not reopen the saved daily plan.");
      return response({ plan });
    } catch {
      return response({ error: "TASK_SELECTION_UNAVAILABLE", message: "Could not load the daily task selection." }, 502);
    }
  };
}
