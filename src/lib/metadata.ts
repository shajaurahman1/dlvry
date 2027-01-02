const SITE_URL = "https://www.moveby.in";

export function pageHead(
  title: string,
  description: string,
  path: string,
  opts?: { noindex?: boolean },
) {
  const canonical = `${SITE_URL}${path}`;
  return {
    meta: [
      { title: `${title} — MOVEBY` },
      { name: "description", content: description },
      { property: "og:title", content: `${title} — MOVEBY` },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { property: "og:url", content: canonical },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: `${title} — MOVEBY` },
      { name: "twitter:description", content: description },
      ...(opts?.noindex ? [{ name: "robots", content: "noindex, nofollow" }] : []),
    ],
    links: [{ rel: "canonical", href: canonical }],
  };
}
