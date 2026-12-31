import subjects from "./legacySubjects.js";

let leafTopics;

function indexLeaves(nodes, index) {
  for (const node of nodes) {
    if (node.topics?.length) indexLeaves(node.topics, index);
    else index.set(node.id, node);
  }
}

export function findLegacyTopic(id) {
  if (!leafTopics) {
    leafTopics = new Map();
    indexLeaves(subjects, leafTopics);
  }
  return leafTopics.get(id);
}

