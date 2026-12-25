import {
  BrainCircuit,
  BriefcaseBusiness,
  CodeXml,
  Cpu,
  Layers3,
  Network,
  Workflow,
} from "lucide-react";
import subjects from "../../data/subjects.js";
import useStudy from "../useStudy";
import TopicTree from "./TopicTree";

const subjectIcons = {
  "core-cs-subjects": Cpu,
  dsa: Workflow,
  "full-stack-development": CodeXml,
  "system-design": Network,
  "software-architecture": Layers3,
  "ai-engineering": BrainCircuit,
  "projects-interview-preparation": BriefcaseBusiness,
};

export default function AllTopics({ priority }) {
  const { study, saveFailed } = useStudy();
  const { completed } = study;

  return (
    <main className="flex min-h-0 flex-col">
      {saveFailed && <p role="alert">Progress could not be saved on this device.</p>}
      <TopicTree subjects={subjects} icons={subjectIcons} completed={completed} priority={priority} />
    </main>
  );
}
