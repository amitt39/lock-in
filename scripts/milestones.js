import path from "../data/full-stack-learning-path.json" with { type: "json" };
import { findRoadmapTopic } from "../data/roadmapTopics.js";

function firstSteps(unitId, count) {
  const unit = path.units.find(({ id }) => id === unitId);
  if (!unit) throw new Error(`Missing Full-Stack unit ${unitId}`);
  return structuredClone(unit.steps.slice(0, count));
}

export const reactStarterMilestone = {
  id: "react-product-list",
  title: "Build an interactive React product list",
  approved: true,
  predecessors: [],
  outcome: "Render products with reusable React components and filter the list as you type.",
  completionExercise: "fullstack-react-exercise-build-a-search-filter",
  steps: firstSteps("react-starter", 2),
};

// Only the preview sequences these two parts of the roadmap together.
// The last step must be the named exercise. Every step must be checked to advance.
export function milestoneFixtures(successorApproved = false) {
  return [
    {
      id: "contact-form",
      title: "Build a contact form",
      approved: true,
      predecessors: [],
      outcome: "Submit a labeled contact form and show the browser rejecting a missing or invalid email.",
      completionExercise: "fullstack-html-exercise-build-a-contact-form-with-native-validation",
      steps: firstSteps("html", 9),
    },
    {
      id: "browser-request",
      title: "Understand a browser request",
      approved: successorApproved,
      predecessors: ["contact-form"],
      outcome: "Use DevTools to trace a request and explain its method, URL, status, headers and response body.",
      completionExercise: "fullstack-internet-and-web-fundamentals-exercise-analyze-a-network-request",
      steps: firstSteps("web-git", 5),
    },
  ];
}

// Check order separately from cycles so a back edge reports the whole loop.
function checkDependencies(nodes, errors) {
  const visiting = new Set();
  const visited = new Set();
  function visit(id) {
    if (visited.has(id)) return;
    const node = nodes.get(id);
    visiting.add(id);
    for (const dependency of node.dependencies) {
      const target = nodes.get(dependency);
      if (!target) {
        errors.push(`${node.label} has missing dependency ${dependency}`);
        continue;
      }
      if (target.order >= node.order) errors.push(`${node.label} has forward dependency ${dependency}`);
      if (visiting.has(dependency)) {
        const chain = [...visiting];
        const cycle = [...chain.slice(chain.indexOf(dependency)), dependency];
        errors.push(`${node.label} has a dependency cycle (${cycle.join(" -> ")})`);
      } else {
        visit(dependency);
      }
    }
    visiting.delete(id);
    visited.add(id);
  }
  for (const id of nodes.keys()) visit(id);
}

export function validateMilestones(milestones) {
  if (!Array.isArray(milestones) || !milestones.length) throw new Error("Missing milestones");
  const errors = [];
  const units = new Map();
  const topics = new Map();

  function register(nodes, id, label, dependencies, milestone) {
    if (typeof id !== "string" || !id.trim()) errors.push(`${label} is missing an ID`);
    else if (nodes.has(id)) errors.push(`${label} duplicates ID from ${nodes.get(id).label}`);
    else {
      if (!Array.isArray(dependencies)) {
        errors.push(`${label} needs an explicit dependency list`);
        dependencies = [];
      }
      if (new Set(dependencies).size !== dependencies.length) errors.push(`${label} has duplicate dependencies`);
      nodes.set(id, { label, dependencies, milestone, order: nodes.size });
    }
  }

  for (const [index, milestone] of milestones.entries()) {
    const { id, steps, completionExercise, predecessors, approved, outcome } = milestone ?? {};
    const label = `Milestone ${index + 1} (${id})`;
    register(units, id, label, predecessors, milestone);
    if (typeof approved !== "boolean") errors.push(`${label} needs an explicit approval state`);
    if (typeof outcome !== "string" || !outcome.trim()) errors.push(`${label} needs an observable outcome`);
    if (!Array.isArray(steps) || !steps.length) {
      errors.push(`${label} has no steps or completion exercise`);
      continue;
    }
    for (const [i, step] of steps.entries()) {
      const stepLabel = `${id} step ${i + 1} (${step?.topicId})`;
      register(topics, step?.topicId, stepLabel, step?.prerequisites, milestone);
      const topic = findRoadmapTopic(step?.topicId);
      if (!topic || topic.recurrence === "daily") errors.push(`${stepLabel} is not a trackable All topics ID`);
      if (i === steps.length - 1) {
        if (!completionExercise) errors.push(`${stepLabel} is missing a declared completion exercise`);
        else if (topic?.type !== "exercise" || step.topicId !== completionExercise || step.prerequisiteOnly) {
          errors.push(`${stepLabel} must be the required completion exercise (${completionExercise})`);
        }
      }
    }
  }

  checkDependencies(units, errors);
  checkDependencies(topics, errors);
  for (const { label, dependencies } of units.values()) {
    for (const id of dependencies) {
      if (units.has(id) && !units.get(id).milestone.approved) errors.push(`${label} needs approved predecessor ${id}`);
    }
  }
  for (const { label, dependencies, milestone } of topics.values()) {
    for (const id of dependencies) {
      const source = topics.get(id)?.milestone;
      if (source && source !== milestone &&
          (!source.approved || !Array.isArray(milestone.predecessors) || !milestone.predecessors.includes(source.id))) {
        errors.push(`${label} requires ${id} from ${source.id}, which is not an explicitly approved predecessor`);
      }
    }
  }
  if (errors.length) throw new Error(errors.join("\n"));
}
