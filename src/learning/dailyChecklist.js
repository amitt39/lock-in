// The caller chooses the actual tasks. This function sets their required order.
export function buildDailyChecklist({ fullStack, dsaReady, dsa, aiLesson, techNews }) {
  const tasks = [["full-stack", fullStack]];
  if (dsaReady) tasks.push(["dsa", dsa]);
  tasks.push(["ai-lesson", aiLesson], ["tech-news", techNews]);

  return tasks.map(([slot, task]) => {
    if (!task?.id || !task.title) {
      throw new TypeError(`Missing task for the ${slot} slot.`);
    }

    return { slot, task, required: true };
  });
}
