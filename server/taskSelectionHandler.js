import { createClient } from "@supabase/supabase-js";
import { readDailyPlan } from "../src/learning/dailyPlanStore.js";
import { selectDailyTasks, TaskSelectionError } from "./taskSelection.js";

const selectionPath = "/api/task-selection";
const todayPlanPath = "/api/today-plan";
const errorStatus = {
  FULL_STACK_PATH_MISSING: 503,
  FULL_STACK_PATH_INVALID: 503,
  MISSING_CANDIDATES: 409,
  INVALID_MODEL_SELECTION: 502,
  MODEL_NOT_CONFIGURED: 503,
  MODEL_UNAVAILABLE: 502,
};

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
  supabaseUrl, supabaseKey, fullStackPath, dsaRoadmap, model, loadStories, requestBackend = fetch,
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

      const options = { client, userId: data.user.id, date, fullStackPath, dsaRoadmap, model, loadStories };
      if (pathname === selectionPath) {
        return response({ date, tasks: await selectDailyTasks(options) });
      }
      return response({ plan: await openTodayPlan(options) });
    } catch (error) {
      if (error instanceof TaskSelectionError) {
        return response({
          error: error.code, message: error.message, ...(error.details ? { details: error.details } : {}),
        }, errorStatus[error.code]);
      }
      return response({ error: "TASK_SELECTION_UNAVAILABLE", message: "Could not load the daily task selection." }, 502);
    }
  };
}

async function openTodayPlan(options) {
  const { client, userId, date } = options;
  const existing = await readDailyPlan(client, userId, date);
  if (existing) return existing;

  try {
    // The selector resolves every included entry from the server's eligible candidate lists.
    const entries = await selectDailyTasks(options);
    const { error } = await client.rpc("save_agent_daily_plan", {
      p_plan_date: date,
      p_tasks: entries.filter(({ slot }) => slot !== "tech-news"),
      p_story: entries.find(({ slot }) => slot === "tech-news")?.task ?? null,
    });
    if (error) throw error;
  } catch (error) {
    const winner = await readDailyPlan(client, userId, date);
    if (winner) return winner;
    throw error;
  }

  const saved = await readDailyPlan(client, userId, date);
  if (!saved) throw new Error("Could not reopen the saved daily plan.");
  return saved;
}
