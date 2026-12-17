import { SITE_URL } from "~/data/site"

// Resource route — see sitemap[.]xml.tsx for why there's no default export.
export function loader() {
  const body = `# AI search and assistant crawlers are welcome on every page.
User-agent: GPTBot
User-agent: OAI-SearchBot
User-agent: ChatGPT-User
User-agent: ClaudeBot
User-agent: Claude-SearchBot
User-agent: Claude-User
User-agent: anthropic-ai
User-agent: PerplexityBot
User-agent: Perplexity-User
User-agent: Google-Extended
User-agent: Applebot-Extended
User-agent: bingbot
Allow: /

User-agent: *
Allow: /

Sitemap: ${SITE_URL}/sitemap.xml
`

  return new Response(body, {
    headers: { "Content-Type": "text/plain" },
  })
}
