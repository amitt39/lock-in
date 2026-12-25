const queries = ["Postgres", "JavaScript", "TypeScript", "React", "browser", "HTTP caching", "LLM", "coding agents"];
const maxAgeSeconds = 21 * 24 * 60 * 60;

const sections = [
  {
    terms: /\b(?:postgres(?:ql)?|sql|databases?|queries|replication|indexes)\b/i,
    relevance: "Useful for building or troubleshooting the database behind a web app.",
  },
  {
    terms: /\b(?:javascript|typescript|react|css|html|frontend|web performance|browsers?|accessibility)\b/i,
    relevance: "Useful for understanding a behavior you might encounter when building a web interface.",
  },
  {
    terms: /\b(?:http|apis?|caching|node[.]js|backend|webhooks?|deploy(?:ment|ing)?)\b/i,
    relevance: "Useful for building, deploying, or debugging the server side of a web app.",
  },
  {
    terms: /\b(?:llms?|coding agents?|ai agents?|language models?|embeddings?|rag|context engineering|model evaluations?)\b/i,
    relevance: "Useful for judging how AI tools behave in real development work.",
  },
];
const practical = /\b(?:how|why|learned|build(?:ing)?|debug(?:ging)?|test(?:ing|s)?|tracing|evaluat\w*|benchmark\w*|production|latency|performance|reliability|profiling|design|internals|failure|memory|token usage|trade[ -]offs?|case stud\w+)\b/i;
const releaseOnly = /\b(?:release notes|changelog|maintenance release|patch release|now generally available)\b|\bv?\d+(?:[.]\d+){1,3}\s+(?:is out|is available|released)\b/i;
const promotionOrExploit = /^(?:show|ask|launch) hn:|\b(?:funding round|proof[- ]of[- ]concept exploit|exploit poc)\b/i;

export function isReleaseStory(story) {
  return typeof story?.url === "string" &&
    /^https:\/\/github[.]com\/[^/]+\/[^/]+\/releases\/tag\//i.test(story.url);
}

export function techStoryUrl(value) {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port ||
        !url.hostname.includes(".") || /^(?:[0-9.]+|localhost)$|[.](?:local|internal|localhost)$/i.test(url.hostname) ||
        url.pathname === "/" ||
        /(?:^|\.)github[.]com$|^arxiv[.]org$|^news[.]ycombinator[.]com$/i.test(url.hostname) ||
        /\/(?:releases?|release-notes|changelog)(?:[/.]|$)/i.test(url.pathname)) return null;

    url.hash = "";
    for (const key of [...url.searchParams.keys()]) {
      if (/^(?:utm_|ref$|fbclid$|gclid$)/i.test(key)) url.searchParams.delete(key);
    }
    url.searchParams.sort();
    return url.href;
  } catch {
    return null;
  }
}

function articleFromHit(hit, now) {
  if (typeof hit.title !== "string" || typeof hit.created_at !== "string") return null;
  const title = hit.title.trim();
  const age = now - Date.parse(hit.created_at);
  if (!title || !Number.isFinite(age) || age < 0 || age > maxAgeSeconds * 1000 ||
      !practical.test(title) || releaseOnly.test(title) || promotionOrExploit.test(title)) return null;

  const section = sections.find(({ terms }) => terms.test(title));
  const url = techStoryUrl(hit.url);
  if (!section || !url || url.length > 300) return null;

  return {
    story: {
      id: `article-${btoa(url).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "")}`,
      title,
      source: new URL(url).hostname.replace(/^www[.]/, ""),
      url,
      relevance: section.relevance,
      publishedAt: new Date(hit.created_at).toISOString(),
    },
    score: Math.min(hit.points ?? 0, 100) +
      (/^(?:how|why|what we learned)\b/i.test(title) ? 25 : 0) -
      (age / (24 * 60 * 60 * 1000)) * 2,
  };
}

async function searchArticles(query, request, now) {
  const params = new URLSearchParams({
    query,
    tags: "story",
    numericFilters: `created_at_i>${Math.floor(now / 1000) - maxAgeSeconds},points>=12`,
    hitsPerPage: "35",
  });
  const response = await request(`https://hn.algolia.com/api/v1/search?${params}`, {
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error("Could not load tech articles.");
  const { hits } = await response.json();
  return hits.map((hit) => articleFromHit(hit, now)).filter(Boolean);
}

export async function fetchTechStories({ request = fetch, now = new Date() } = {}) {
  const results = await Promise.allSettled(queries.map((query) => searchArticles(query, request, now.getTime())));
  const usable = results.filter((result) => result.status === "fulfilled");
  if (usable.length === 0) throw new Error("The tech news feed is unavailable.");

  const ranked = usable.flatMap(({ value }) => value).sort((a, b) =>
    b.score - a.score || b.story.publishedAt.localeCompare(a.story.publishedAt) ||
    a.story.id.localeCompare(b.story.id),
  );
  return [...new Map(ranked.map(({ story }) => [story.id, story])).values()].slice(0, 18);
}
