import assert from "node:assert/strict";
import test from "node:test";
import { createClient } from "@supabase/supabase-js";
import { readDailyTechNews, readDailyTechNewsChoices, setTechNewsRead } from "./dailyTechNews.js";
import { fetchTechStories, techStoryUrl } from "./techNewsFeed.js";

const userId = "test-account";
const first = { id: "article-first", title: "Why PostgreSQL queries get slower", url: "https://example.com/postgres" };
const second = { id: "article-second", title: "How to evaluate coding agents", url: "https://example.com/agents" };
const release = { id: "vitejs/vite@v8", title: "Vite v8 released", url: "https://github.com/vitejs/vite/releases/tag/v8" };

function createTestClient(saved) {
  return createClient("https://example.test", "test-key", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      async fetch(input, init) {
        const url = new URL(input);
        assert.equal(url.pathname, "/rest/v1/daily_tech_news");
        assert.equal(url.searchParams.get("user_id"), `eq.${userId}`);
        const date = url.searchParams.get("news_date")?.slice(3);
        const row = saved.get(date);
        if (init.method === "PATCH") {
          const body = JSON.parse(init.body);
          assert.deepEqual(Object.keys(body), ["is_read"]);
          row.is_read = body.is_read;
          return Response.json({ is_read: row.is_read });
        }

        assert.equal(init.method, "GET");
        if (url.searchParams.has("story_id")) {
          const ids = url.searchParams.get("story_id").slice(4, -1).split(",");
          return Response.json([...saved.values()].filter(({ story_id }) => ids.includes(story_id)));
        }
        return Response.json(row ? [row] : []);
      },
    },
  });
}

test("the saved story remains pinned when the reader checks it off or undoes it", async () => {
  const date = "2026-12-25";
  const client = createTestClient(new Map([[date, { story_id: first.id, story: first, is_read: false }]]));
  assert.deepEqual(await readDailyTechNews(client, { userId, date }), { story_id: first.id, story: first, is_read: false });
  assert.equal(await setTechNewsRead(client, { userId, date, read: true }), true);

  const reopened = await readDailyTechNews(client, { userId, date });
  assert.equal(reopened.story.id, first.id);
  assert.equal(reopened.is_read, true);
  assert.deepEqual(await readDailyTechNewsChoices(client, {
    userId, date, loadStories: () => assert.fail("The existing day should use its saved story."),
  }), [first]);
  assert.equal(await setTechNewsRead(client, { userId, date, read: false }), false);
});

test("the next open day's candidates exclude all previously assigned stories", async () => {
  const saved = new Map([["2026-12-25", { story_id: first.id, story: first, is_read: false }]]);
  const client = createTestClient(saved);
  const date = "2026-12-26";
  assert.deepEqual(await readDailyTechNewsChoices(client, { userId, date, loadStories: () => [first, second] }), [second]);
  assert.equal(saved.get("2026-12-25").is_read, false);
  assert.equal(await readDailyTechNews(client, { userId, date }), null);
});

test("a saved release is excluded from agent candidates whether or not a replacement is available", async () => {
  const date = "2026-12-25";
  const saved = new Map([[date, { story_id: release.id, story: release, is_read: true }]]);
  const client = createTestClient(saved);
  assert.deepEqual(await readDailyTechNewsChoices(client, { userId, date, loadStories: () => [first] }), [first]);
  assert.deepEqual(await readDailyTechNewsChoices(client, { userId, date, loadStories: () => [] }), []);
  assert.equal(saved.get(date).story, release);
});

test("the feed prefers relevant engineering articles and rejects release notes, promotions, and old links", async () => {
  const now = new Date("2026-12-25T12:00:00.000Z");
  const hit = (story, points, created_at = "2026-12-24") => ({
    title: story.title, url: story.url, points, created_at,
  });
  const stories = await fetchTechStories({
    now,
    request: async (url) => {
      const query = new URL(url).searchParams.get("query");
      if (query === "Postgres") return Response.json({ hits: [
        hit(first, 91),
        hit({ ...first, url: first.url + "?utm_source=feed#intro" }, 90),
        hit({ title: "Why Vite v8 released", url: release.url }, 200),
        hit({ title: "How to debug React applications", url: "https://example.com/old" }, 90, "2026-11-01"),
        hit({ title: "Show HN: How we built an LLM tool", url: "https://example.com/launch" }, 300),
      ] });
      if (query === "coding agents") return Response.json({ hits: [hit(second, 60, "2026-12-25")] });
      return new Response(null, { status: 503 });
    },
  });
  assert.deepEqual(stories.map(({ title }) => title), [first.title, second.title]);
  assert.equal(stories[0].url, first.url);
  assert.match(stories[0].relevance, /database/);
  assert.equal(techStoryUrl("javascript:alert(1)"), null);
  assert.equal(techStoryUrl(release.url), null);
});
