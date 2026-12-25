import subjects from "./subjects.json" with { type: "json" };
import preparationModules from "./projects-interview-preparation/index.js";

export default subjects.map((subject) =>
  subject.id === "projects-interview-preparation"
    ? {
        ...subject,
        topics: subject.topics.map((module) => ({
          ...module,
          topics: preparationModules[module.id],
        })),
      }
    : subject,
);
