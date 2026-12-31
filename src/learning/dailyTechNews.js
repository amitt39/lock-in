export async function readDailyTechNews(client, { userId, date }) {
  const { data, error } = await client.from("daily_tech_news")
    .select("story,is_read")
    .eq("user_id", userId)
    .eq("news_date", date)
    .maybeSingle();

  if (error) throw error;
  return data;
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
