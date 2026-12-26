export function selectDsaTopic(roadmap, completed) {
  const finishedUnits = new Set();
  for (const { order, prerequisites, topicIds } of roadmap) {
    const topicId = topicIds.find((id) => !completed.has(id));
    if (topicId) {
      return prerequisites.every((required) => finishedUnits.has(required))
        ? { topicId }
        : { blocked: true };
    }
    finishedUnits.add(order);
  }
  return { complete: true };
}
