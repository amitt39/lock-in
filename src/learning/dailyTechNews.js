import { fetchTechStories, isReleaseStory } from "./techNewsFeed.js";

let feedRequest;
function loadPublicFeed() {
  feedRequest ??= fetchTechStories().finally(() => { feedRequest = undefined; });
  return feedRequest;
}

export async function readDailyTechNews(client, { userId, date }) {
  const { data, error } = await client.from("daily_tech_news")
    .select("story,is_read")
    .eq("user_id", userId)
    .eq("news_date", date)
    .maybeSingle();

  if (error) throw error;
  return data;
}

async function excludeSeenStories(client, userId, stories) {
  const { data: previous, error: historyError } = await client.from("daily_tech_news")
    .select("story_id")
    .eq("user_id", userId)
    .in("story_id", stories.map(({ id }) => id));
  if (historyError) throw historyError;
  const shown = new Set(previous.map(({ story_id }) => story_id));
  return stories.filter(({ id }) => !shown.has(id));
}

export async function readDailyTechNewsChoices(client, { userId, date, loadStories = loadPublicFeed }) {
  const existing = await readDailyTechNews(client, { userId, date });
  if (existing && !isReleaseStory(existing.story)) return [existing.story];
  const stories = await loadStories();
  return stories.length ? excludeSeenStories(client, userId, stories) : [];
}

export async function loadDailyTechNews(client, { userId, date, loadStories = loadPublicFeed }) {
  const existing = await readDailyTechNews(client, { userId, date });
  const replacingRelease = isReleaseStory(existing?.story);
  if (existing && !replacingRelease) return existing;

  const stories = await loadStories();
  if (stories.length === 0) return null;

  const choices = await excludeSeenStories(client, userId, stories);

  for (const story of choices) {
    const { error } = await (replacingRelease
      ? client.rpc("replace_daily_release_news", {
          p_date: date,
          p_story_id: story.id,
          p_story: story,
        })
      : client.from("daily_tech_news").upsert(
          { user_id: userId, news_date: date, story_id: story.id, story },
          { onConflict: "user_id,news_date", ignoreDuplicates: true },
        ));

    // A concurrent request on another date may already have saved this story.
    if (error && error.code !== "23505") throw error;
    const saved = await readDailyTechNews(client, { userId, date });
    if (saved && !isReleaseStory(saved.story)) return saved;
    if (!error) throw new Error("The story could not be read after saving.");
  }

  const latest = await readDailyTechNews(client, { userId, date });
  return isReleaseStory(latest?.story) ? null : latest;
}

export async function setTechNewsRead(client, { userId, date, read }) {
  const { data, error } = await client.from("daily_tech_news")
    .update({ is_read: read })
    .eq("user_id", userId)
    .eq("news_date", date)
    .select("is_read")
    .single();

  if (error) throw error;
  return data.is_read;
}
