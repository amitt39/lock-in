import guides from "./learningGuides.json" with { type: "json" };

export const syllabusContext = {
  target: "Junior full-stack developer at a startup, by end of April 2027.",
  time: "About 4 hours a day (about 3 on full-stack, 1 on DSA).",
  doneWhen: "explain it in your own words, use it without AI, and fix it when it breaks.",
};

const modules = [
  ["web-basics", "Web basics", [
    ["html", "HTML: document structure, semantic tags, links, images", [
      "fullstack-html-concept-introduction-to-html",
      "fullstack-html-concept-html-document-structure",
      "fullstack-html-concept-attributes",
    ]],
    ["forms", "Forms: input types, labels, native validation, submission", [
      "fullstack-html-concept-forms",
      "fullstack-html-concept-input-types",
      "fullstack-html-concept-labels",
      "fullstack-html-concept-native-form-validation",
      "fullstack-html-concept-form-submission",
    ]],
    ["accessibility", "Accessibility: keyboard use, alt text, focus"],
    ["css", "CSS: selectors, cascade, specificity, box model, units"],
    ["layout", "Layout: Flexbox, Grid, positioning, z-index"],
    ["responsive", "Responsive: mobile-first, media queries, fluid sizing"],
    ["tailwind", "Tailwind: utilities, breakpoints, dark mode"],
    ["build", "Build: a responsive page with a validated form", [
      "fullstack-html-exercise-build-a-contact-form-with-native-validation",
    ]],
  ]],
  ["javascript", "JavaScript", [
    ["types", "Types, coercion, == vs ===, value vs reference, shallow and deep copy"],
    ["functions", "Functions, callbacks, scope, hoisting, closures, this"],
    ["arrays-objects", "Arrays (map, filter, reduce, find, sort), objects, destructuring, spread"],
    ["modules", "Prototypes, classes, ES modules"],
    ["async", "Event loop, promises, async/await, Promise.all"],
    ["fetch", "fetch, HTTP errors, cancellation, race conditions"],
    ["dom", "DOM, events, bubbling, delegation, storage"],
    ["debounce-throttle", "Debounce and throttle"],
    ["build", "Build: a search box that calls an API and ignores stale results"],
  ]],
  ["tools-typescript", "Tools and TypeScript", [
    ["git", "Git: commit, branch, merge, rebase, conflicts, pull requests"],
    ["tools", "npm, package.json, DevTools, breakpoints"],
    ["types", "Types, interfaces, unions, narrowing"],
    ["generics", "Generics, utility types, unknown vs any"],
    ["build", "Build: convert the search app to strict TypeScript"],
  ]],
  ["react-next", "React and Next.js", [
    ["components", "Components, props, state, lists and keys", [
      "fullstack-react-exercise-build-a-product-listing-page",
      "fullstack-react-exercise-build-a-search-filter",
    ]],
    ["effects", "Effects, cleanup, refs, custom hooks"],
    ["forms", "Forms, loading, error and empty states"],
    ["rendering", "Re-rendering and when to memoize"],
    ["context-query", "Context, TanStack Query"],
    ["next", "Next.js: routing, layouts, server and client components, data fetching, caching"],
    ["build", "Build: a dashboard with filters and pagination"],
  ]],
  ["backend", "Backend", [
    ["http", "HTTP: methods, status codes, headers, cookies, CORS"],
    ["node", "Node.js: event loop, files, environment variables, streams (basics)"],
    ["express", "Express: routing, middleware, central error handling"],
    ["rest", "REST design, pagination, validation with Zod"],
    ["build", "Build: a CRUD API with validation and errors"],
  ]],
  ["database", "Database", [
    ["sql", "SQL: CRUD, joins, grouping, subqueries, CTEs"],
    ["schema", "Schema design, relationships, keys, constraints, normalization"],
    ["queries", "Indexes, EXPLAIN, transactions, N+1 queries"],
    ["migrations-orm", "Migrations and one ORM (Prisma or Drizzle)"],
    ["build", "Build: connect your API to PostgreSQL"],
  ]],
  ["auth-security", "Auth and security", [
    ["auth", "Password hashing with a library, sessions, JWT, secure cookies, OAuth basics"],
    ["ownership", "Roles and ownership checks"],
    ["security", "SQL injection, XSS, CSRF, secrets, rate limiting"],
    ["build", "Build: users can access only their own data"],
  ]],
  ["shipping", "Shipping", [
    ["tests", "Unit, API and one end-to-end test"],
    ["ci", "Docker basics, GitHub Actions"],
    ["deployment", "Deployment, logs, error monitoring, rollback"],
    ["build", "Build: deploy the full app with tests running in CI"],
  ]],
  ["dsa", "DSA", [
    ["dsa-time-and-space-complexity-concept-big-o-notation", "Big O"],
    ["collections", "Arrays, strings, hashing"],
    ["search", "Two pointers, sliding window, binary search"],
    ["linear-structures", "Stacks, queues, linked lists"],
    ["trees-graphs", "Recursion, trees, graph BFS and DFS"],
    ["heaps-dp", "Heaps, basic dynamic programming"],
  ]],
  ["startup-extras", "Startup extras", [
    ["llm", "LLM APIs, streaming, structured output, tool calling, basic RAG"],
    ["system-design", "System design basics: caching, queues, load balancing, scaling"],
  ]],
];

export const shippingBuildId = "fullstack-syllabus-shipping-build";

const previousByTrack = {};
const studyModules = modules.map(([id, title, items]) => {
  const track = id === "dsa" ? "dsa" : "full-stack";
  const later = id === "startup-extras";
  const topics = [];
  for (const [key, topicTitle, guideIds = []] of items) {
    const build = key === "build";
    const prefix = track === "dsa" ? "dsa" : "fullstack";
    const topicId = key.startsWith("dsa-") ? key : `${prefix}-syllabus-${id}-${key}`;
    const prerequisites = new Set();
    if (later) prerequisites.add(shippingBuildId);
    if (build) topics.forEach((topic) => prerequisites.add(topic.id));
    const previous = previousByTrack[track];
    if (previous) prerequisites.add(previous);
    topics.push({ id: topicId, title: topicTitle, track, build, later, prerequisites: [...prerequisites], guideIds });
    previousByTrack[track] = topicId;
  }
  return { id, title, topics };
});

export const studyTopics = studyModules.flatMap(({ topics }) => topics);
export const studyTopicsById = new Map(studyTopics.map((topic) => [topic.id, topic]));

export const studySections = [
  { id: "now", title: "Now", topics: studyModules.slice(0, -1) },
  { id: "later", title: "Later", topics: studyModules.slice(-1) },
];

export const jobProof = [
  ["deployed-project", "One deployed project with real users"],
  ["readme", "README with setup, demo and known limits"],
  ["architecture", "Explain the architecture and trade-offs out loud"],
  ["resume-github", "One-page resume and clean GitHub profile"],
  ["apply", "Start applying in February"],
  ["founders", "Message founders directly with relevant work"],
].map(([id, title]) => ({ id: `job-proof-${id}`, title }));

export function supportingGuides(topic) {
  return (topic.guideIds ?? []).map((id) => guides[id]);
}
