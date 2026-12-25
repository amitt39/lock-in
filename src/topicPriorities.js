export const priorityLabels = {
  P0: "Must Know",
  P1: "Should Know",
  P2: "Good to Know",
};

export function filterTopics(nodes, priority) {
  if (priority === "All") return nodes;

  return nodes.flatMap((node) => {
    if (!node.topics?.length) return node.priority === priority ? [node] : [];

    const topics = filterTopics(node.topics, priority);
    return topics.length ? [{ ...node, topics }] : [];
  });
}
