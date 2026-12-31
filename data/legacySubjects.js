import subjects from "./subjects.json" with { type: "json" };
import aiConcepts from "./ai-concepts.json" with { type: "json" };
import preparationModules from "./projects-interview-preparation/index.js";
import { techNewsTopic } from "./tech-news-topic.js";

export default subjects.flatMap((subject) => {
  if (subject.id === "ai-engineering") return [aiConcepts, subject];
  if (subject.id !== "projects-interview-preparation") return [subject];

  return [{
    ...subject,
    topics: subject.topics.map((module) => ({
      ...module,
      topics: module.id === "prep-personal-branding-and-networking"
        ? [...preparationModules[module.id], techNewsTopic]
        : preparationModules[module.id],
    })),
  }];
});
