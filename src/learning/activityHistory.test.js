import assert from "node:assert/strict";
import test from "node:test";
import { createClient } from "@supabase/supabase-js";
import { historyDateOffset, loadActivityHistory } from "./activityHistory.js";

const userId = "history-account";
const aiId = "ai-concepts-origins-what-is-ai";
const dsaId = "dsa-programming-fundamentals-concept-variables-and-constants";
const exerciseId = "fullstack-html-exercise-build-a-registration-form";
const ai = { slot: "ai-lesson", task: { id: aiId, topicId: aiId, title: "Old AI title" }, required: true };
const dsa = { slot: "dsa", task: { id: dsaId, topicId: dsaId }, required: true };
const extra = { slot: "full-stack", task: { id: exerciseId }, required: false };

function createTestClient(tables) {
  return createClient("https://example.test", "test-key", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      async fetch(input, init) {
        const url = new URL(input);
        const table = url.pathname.split("/").at(-1);
        const params = url.searchParams;
        if (table === "read_daily_full_stack_extras") {
          assert.equal(init.method, "POST");
          const { p_dates } = JSON.parse(init.body);
          return Response.json((tables.daily_full_stack_extras ?? []).filter(({ plan_date }) => p_dates.includes(plan_date)));
        }
        assert.equal(init.method, "GET");
        assert.equal(params.get("user_id"), `eq.${userId}`);
        let rows = [...(tables[table] ?? [])];
        for (const [field, filter] of params) {
          if (filter.startsWith("lt.")) rows = rows.filter((row) => row[field] < filter.slice(3));
          if (filter.startsWith("in.(")) {
            const ids = filter.slice(4, -1).split(",");
            rows = rows.filter((row) => ids.includes(row[field]));
          }
        }
        const sort = params.get("order");
        if (sort) {
          const [field, direction] = sort.split(".");
          assert.equal(direction, "desc");
          rows.sort((a, b) => b[field].localeCompare(a[field]));
        }
        if (params.has("limit")) rows = rows.slice(0, Number(params.get("limit")));
        return Response.json(rows);
      },
    },
  });
}

test("History merges real past checklists and news, excludes today, and keeps completion tied to the day", async () => {
  const client = createTestClient({
    daily_plans: [
      { plan_date: "2026-12-25", tasks: [ai] },
      { plan_date: "2026-12-24", tasks: [ai, dsa, extra] },
      { plan_date: "2026-12-22", tasks: [dsa] },
    ],
    daily_tech_news: [
      { news_date: "2026-12-25", story: { title: "Today’s story" }, is_read: true },
      { news_date: "2026-12-24", story: { title: "A database article" }, is_read: false },
      { news_date: "2026-12-23", story: { title: "An AI article" }, is_read: true },
    ],
    topic_completions: [
      { topic_id: aiId, completed_at: new Date(2026, 11, 25, 12).toISOString() },
      { topic_id: dsaId, completed_at: new Date(2026, 11, 24, 12).toISOString() },
    ],
    daily_task_completions: [
      { plan_date: "2026-12-24", slot: "full-stack", task_id: exerciseId, completed_at: new Date(2026, 11, 24, 12).toISOString() },
    ],
  });
  const { days, nextBefore } = await loadActivityHistory(client, { userId, before: "2026-12-25" });

  assert.deepEqual(days.map(({ date }) => date), ["2026-12-24", "2026-12-23", "2026-12-22"]);
  assert.deepEqual(days[0].items.map(({ title, extra, status }) => [title, extra, status]), [
    ["What Is Artificial Intelligence?", false, "Unfinished"],
    ["Variables and Constants", false, "Completed"],
    ["Build a Registration Form", true, "Completed"],
    ["A database article", false, "Unread"],
  ]);
  assert.equal(days[1].items[0].status, "Read");
  assert.equal(days[2].items[0].status, "Unfinished");
  assert.equal(nextBefore, null);
});

test("History paginates merged dates without skipping news-only or checklist-only days", async () => {
  const dates = Array.from({ length: 13 }, (_, i) => `2026-12-${String(24 - i).padStart(2, "0")}`);
  const client = createTestClient({
    daily_plans: dates.filter((_, i) => i % 2 === 0).map((plan_date) => ({ plan_date, tasks: [ai] })),
    daily_tech_news: dates.filter((_, i) => i % 2 === 1).map((news_date) => ({ news_date, story: { title: "Story" }, is_read: false })),
  });

  const first = await loadActivityHistory(client, { userId, before: "2026-12-25" });
  assert.equal(first.days.length, 10);
  const second = await loadActivityHistory(client, { userId, before: first.nextBefore });
  assert.deepEqual([...first.days, ...second.days].map(({ date }) => date), dates);
  assert.equal(second.nextBefore, null);
});

test("History shows only the roadmap entries for a plan saved without news", async () => {
  const date = "2026-12-24";
  const client = createTestClient({
    daily_plans: [{ plan_date: date, tasks: [{ ...extra, required: true }, dsa, ai], news_omitted: true }],
    daily_tech_news: [{ news_date: date, story: { title: "An independently saved story" }, is_read: false }],
  });
  const { days } = await loadActivityHistory(client, { userId, before: "2026-12-25" });
  assert.equal(days.length, 1);
  assert.equal(days[0].date, date);
  assert.deepEqual(days[0].items.map(({ slot }) => slot), ["full-stack", "dsa", "ai-lesson"]);
});

test("History retains a saved empty day and shows only the article on a news-only day", async () => {
  const date = "2026-12-24";
  const emptyDate = "2026-12-23";
  const client = createTestClient({
    daily_plans: [
      { plan_date: date, tasks: [], news_omitted: false },
      { plan_date: emptyDate, tasks: [], news_omitted: true },
    ],
    daily_tech_news: [{ news_date: date, story: { title: "The saved article" }, is_read: true }],
  });
  const { days } = await loadActivityHistory(client, { userId, before: "2026-12-25" });
  assert.deepEqual(days.map(day => [day.date, day.items.map(({ slot, status }) => [slot, status])]), [
    [date, [["tech-news", "Read"]]],
    [emptyDate, []],
  ]);
});

test("History lists extras only on the date they were assigned and completed", async () => {
  const date = "2026-12-24";
  const yesterday = "2026-12-23";
  const completed = "fullstack-html-concept-html-document-structure";
  const later = "fullstack-html-concept-forms";
  const unfinished = "fullstack-html-concept-input-types";
  const client = createTestClient({
    daily_plans: [date, yesterday].map((plan_date) => ({ plan_date, tasks: [ai], news_omitted: true })),
    daily_full_stack_extras: [
      { plan_date: date, topic_id: completed, completed_on: date },
      { plan_date: date, topic_id: later, completed_on: "2026-12-25" },
      { plan_date: date, topic_id: unfinished, completed_on: null },
      { plan_date: yesterday, topic_id: completed, completed_on: date },
    ],
  });
  const { days } = await loadActivityHistory(client, { userId, before: "2026-12-25" });
  assert.deepEqual(days.map((day) => day.items.filter(({ slot }) => slot === "extras").map(({ id }) => id)), [[completed], []]);
});

test("History is empty when the account has only today's tasks", async () => {
  const client = createTestClient({ daily_plans: [{ plan_date: "2026-12-25", tasks: [ai] }] });
  assert.deepEqual(await loadActivityHistory(client, { userId, before: "2026-12-25" }), {
    days: [], nextBefore: null,
  });
});

test("yesterday resolves correctly across a month or year boundary", () => {
  assert.equal(historyDateOffset("2027-01-01", -1), "2026-12-31");
});

test("4 AM checkmarks count for the previous evening without reclassifying older checkmarks", async () => {
  const timestamp = new Date(2026, 11, 25, 3, 59).toISOString();
  const client = createTestClient({
    daily_plans: [{ plan_date: "2026-12-24", tasks: [ai, dsa] }],
    topic_completions: [
      { topic_id: aiId, completed_at: timestamp, day_start_hour: 4 },
      { topic_id: dsaId, completed_at: timestamp, day_start_hour: 0 },
    ],
  });

  const { days } = await loadActivityHistory(client, { userId, before: "2026-12-25" });
  assert.deepEqual(days[0].items.map(({ status }) => status), ["Completed", "Unfinished"]);
});
