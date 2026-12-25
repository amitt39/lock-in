import assert from "node:assert/strict";
import test from "node:test";
import { createClient } from "@supabase/supabase-js";
import { loadDailyTechNews, setTechNewsRead } from "./dailyTechNews.js";
import { fetchTechStories, techStoryUrl } from "./techNewsFeed.js";

const userId = "test-account";
const first = { id: "article-first", title: "Why PostgreSQL queries get slower", url: "https://example.com/postgres" };
const second = { id: "article-second", title: "How to evaluate coding agents", url: "https://example.com/agents" };
const release = { id: "vitejs/vite@v8", title: "Vite v8 released", url: "https://github.com/vitejs/vite/releases/tag/v8" };

function createTestClient() {
  const saved = new Map();
  const client = createClient("https://example.test", "test-key", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      async fetch(input, init) {
        const url = new URL(input);
        const body = init.body ? JSON.parse(init.body) : null;
        if (url.pathname === "/rest/v1/rpc/replace_daily_release_news") {
          const previous = saved.get(body.p_date);
          assert.equal(previous.story_id, release.id);
          saved.set(body.p_date, { ...previous, story_id: body.p_story_id, story: body.p_story, is_read: false });
          return Response.json(true);
        }

        assert.equal(url.pathname, "/rest/v1/daily_tech_news");
        if (init.method === "POST") {
          assert.equal(body.user_id, userId);
          assert.equal(url.searchParams.get("on_conflict"), "user_id,news_date");
          if (!saved.has(body.news_date)) saved.set(body.news_date, { ...body, is_read: false });
          return new Response(null, { status: 201 });
        }

        assert.equal(url.searchParams.get("user_id"), `eq.${userId}`);
        if (url.searchParams.has("story_id")) {
          const ids = url.searchParams.get("story_id").slice(4, -1).split(",");
          return Response.json([...saved.values()].filter(({ story_id }) => ids.includes(story_id)));
        }

        const date = url.searchParams.get("news_date").slice(3);
        const row = saved.get(date);
        if (init.method === "PATCH") {
          assert.deepEqual(Object.keys(body), ["is_read"]);
          row.is_read = body.is_read;
          return Response.json({ is_read: row.is_read });
        }
        return Response.json(row ? [row] : []);
      },
    },
  });
  return { client, saved };
}

test("Today's story stays pinned after marking it read and reopening", async () => {
  const { client, saved } = createTestClient();
  const date = "2026-12-25";
  const initial = await loadDailyTechNews(client, { userId, date, loadStories: async () => [first, second] });
  assert.equal(initial.story_id, first.id);
  assert.equal(initial.is_read, false);
  assert.equal(await setTechNewsRead(client, { userId, date, read: true }), true);

  const reopened = await loadDailyTechNews(client, {
    userId, date, loadStories: () => assert.fail("The existing day should use its saved story."),
  });
  assert.equal(reopened.story_id, first.id);
  assert.equal(reopened.is_read, true);
  assert.equal(await setTechNewsRead(client, { userId, date, read: false }), false);
  assert.equal(saved.size, 1);
});

test("the next open day gets a new story and keeps yesterday's unread status", async () => {
  const { client, saved } = createTestClient();
  const loadStories = async () => [first, second];
  await loadDailyTechNews(client, { userId, date: "2026-12-25", loadStories });
  const next = await loadDailyTechNews(client, { userId, date: "2026-12-27", loadStories });
  assert.equal(next.story_id, second.id);
  assert.equal(saved.get("2026-12-25").is_read, false);
  assert.equal(saved.has("2026-12-26"), false);
  assert.equal(await loadDailyTechNews(client, { userId, date: "2026-12-28", loadStories }), null);
});

test("a saved release is replaced once with a fresh unread article", async () => {
  const { client, saved } = createTestClient();
  const date = "2026-12-25";
  saved.set(date, { story_id: release.id, story: release, is_read: true });

  const replacement = await loadDailyTechNews(client, { userId, date, loadStories: async () => [first] });
  assert.equal(replacement.story_id, first.id);
  assert.equal(replacement.is_read, false);

  const reopened = await loadDailyTechNews(client, {
    userId, date, loadStories: () => assert.fail("A saved article should remain pinned."),
  });
  assert.equal(reopened.story_id, first.id);
});

test("a saved release is not displayed when there is no useful replacement", async () => {
  const { client, saved } = createTestClient();
  const date = "2026-12-25";
  saved.set(date, { story_id: release.id, story: release, is_read: false });
  assert.equal(await loadDailyTechNews(client, { userId, date, loadStories: async () => [] }), null);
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
