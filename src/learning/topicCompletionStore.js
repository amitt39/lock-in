export async function setTopicCompletion(client, { userId, topicId, done }) {
  const table = client.from("topic_completions");
  const { error } = await (done
    ? table.upsert(
        { user_id: userId, topic_id: topicId },
        { onConflict: "user_id,topic_id", ignoreDuplicates: true },
      )
    : table.delete().eq("user_id", userId).eq("topic_id", topicId));
  if (error) throw error;
}
