import type { MetadataRoute } from "next";

// Explicit per-bot rules for AI search/answer engines, alongside the wildcard
// rule, so this site is unambiguously crawlable by the crawlers that power
// ChatGPT's search, Perplexity, and Claude - not just implicitly allowed via
// "*". Same allow/disallow policy as everyone else: the homepage, not the
// private per-partner survey funnels or the API.
const AI_CRAWLER_USER_AGENTS = [
  "OAI-SearchBot",
  "ChatGPT-User",
  "GPTBot",
  "PerplexityBot",
  "ClaudeBot",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/survey/", "/api/"],
      },
      ...AI_CRAWLER_USER_AGENTS.map((userAgent) => ({
        userAgent,
        allow: "/",
        disallow: ["/survey/", "/api/"],
      })),
    ],
    sitemap: "https://maibinsuranceservices.com/sitemap.xml",
  };
}
