import fs from "node:fs"
import path from "node:path"
import type { Config } from "@react-router/dev/config"

import { OG_PAGES } from "./app/data/og-pages"

const CONTENT_DIR = path.resolve(__dirname, "content")

/**
 * Minimal YAML frontmatter reader — good enough for the flat string/boolean
 * fields our MDX frontmatter uses (title, summary, publishedAt, draft, ...).
 * Runs in Node at config time, so it can't use import.meta.glob (that's a
 * Vite-only feature) or the app's own lib/content.ts (which does the same
 * validation at runtime, in the browser).
 */
function readDraftFlag(filePath: string): boolean {
  const raw = fs.readFileSync(filePath, "utf-8")
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/)
  if (!match) return false
  const draftLine = match[1].split(/\r?\n/).find((line) => /^draft\s*:/.test(line))
  if (!draftLine) return false
  const value = draftLine.split(":").slice(1).join(":").trim()
  return value === "true"
}

function slugsFor(collection: "updates" | "guides"): string[] {
  const dir = path.join(CONTENT_DIR, collection)
  if (!fs.existsSync(dir)) return []
  return fs
    .readdirSync(dir)
    .filter((file) => file.endsWith(".mdx"))
    .filter((file) => !readDraftFlag(path.join(dir, file)))
    .map((file) => file.replace(/\.mdx$/, ""))
}

export default {
  ssr: false,
  async prerender({ getStaticPaths }) {
    const updates = slugsFor("updates")
    const guides = slugsFor("guides")
    return [
      ...getStaticPaths(),
      ...updates.map((slug) => `/updates/${slug}`),
      ...guides.map((slug) => `/guides/${slug}`),
      // Generated share cards (routes/og.auto.$.tsx).
      ...Object.keys(OG_PAGES).map((key) => `/og/auto/${key}.png`),
      ...updates.map((slug) => `/og/auto/updates/${slug}.png`),
      ...guides.map((slug) => `/og/auto/guides/${slug}.png`),
      // Matches only the `*` catch-all (routes/not-found.tsx). buildEnd moves
      // it to build/client/404.html, which Vercel serves with HTTP 404 for any
      // path that isn't a file in the build, so unknown URLs aren't soft 404s.
      "/404",
    ]
  },
  async buildEnd({ reactRouterConfig }) {
    const client = path.join(reactRouterConfig.buildDirectory, "client")
    fs.renameSync(path.join(client, "404", "index.html"), path.join(client, "404.html"))
    // Without the folder, /404 itself is a 404 too rather than a 200 page.
    fs.rmSync(path.join(client, "404"), { recursive: true, force: true })
  },
} satisfies Config
