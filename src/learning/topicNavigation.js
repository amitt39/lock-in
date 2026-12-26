import subjects from "../../data/subjects.js";

export function topicViewHash({ tab, subjectId, moduleId, topicId }) {
  if (tab !== "all") return "";
  return "#" + ["all", subjectId, moduleId, topicId].filter(Boolean).map(encodeURIComponent).join("/");
}

export function readTopicView(hash) {
  if (!/^#all(?:\/|$)/.test(hash)) return null;
  try {
    const [, subjectId, moduleId, topicId] = hash.slice(1).split("/").map(decodeURIComponent);
    const subject = subjects.find(({ id }) => id === subjectId);
    const module = subject?.topics?.find(({ id }) => id === moduleId);
    const topic = topicId && module && moduleTopicEntries(module).find(({ node }) => node.id === topicId);
    return {
      tab: "all",
      ...(subject && { subjectId }),
      ...(module && { moduleId }),
      ...(topic && { topicId }),
    };
  } catch {
    return { tab: "all" };
  }
}

export function moduleTopicEntries(module) {
  const entries = [];
  function visit(nodes, parent, groups) {
    for (const node of nodes) {
      entries.push({ node, parent, groups });
      if (node.topics?.length) visit(node.topics, node, [...groups, node.title]);
    }
  }
  visit(module.topics ?? [], null, []);
  return entries;
}

export function followTopicLink(event, navigate) {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
      event.altKey || event.shiftKey) return;
  event.preventDefault();
  navigate();
}
