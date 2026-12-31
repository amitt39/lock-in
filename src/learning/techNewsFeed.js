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
