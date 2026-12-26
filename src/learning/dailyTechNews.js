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
