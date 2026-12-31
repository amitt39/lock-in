import assert from "node:assert/strict";
import test from "node:test";
import { createClient } from "@supabase/supabase-js";
import { readDailyTechNews, setTechNewsRead } from "./dailyTechNews.js";
import { techStoryUrl } from "./techNewsFeed.js";

const userId = "test-account";
const first = { id: "article-first", title: "Why PostgreSQL queries get slower", url: "https://example.com/postgres" };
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
  assert.equal(await setTechNewsRead(client, { userId, date, read: false }), false);
});

test("historical story links are validated before rendering", () => {
  assert.equal(techStoryUrl(first.url + "?utm_source=feed#intro"), first.url);
  assert.equal(techStoryUrl("javascript:alert(1)"), null);
  assert.equal(techStoryUrl(release.url), null);
});
