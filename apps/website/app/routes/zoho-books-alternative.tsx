import { AlternativePage } from "~/components/alternative/alternative-page"
import { ZOHO_BOOKS } from "~/data/alternatives"
import { ogImage } from "~/lib/og"
import { pageMeta } from "~/lib/seo"

// Draft for review: `published: false` in data/alternatives.ts keeps it
// noindex. It is also unlinked and left out of CORE_STATIC_PATHS
// (lib/sitemap.ts) and public/llms.txt. Publishing means all three.
// eslint-disable-next-line react-refresh/only-export-components -- route module convention: meta + default component
export function meta() {
  return pageMeta({
    title: ZOHO_BOOKS.meta.title,
    description: ZOHO_BOOKS.meta.description,
    path: `/${ZOHO_BOOKS.slug}`,
    image: ogImage("zoho-books-alternative"),
    noindex: !ZOHO_BOOKS.published,
  })
}

export default function ZohoBooksAlternative() {
  return <AlternativePage alt={ZOHO_BOOKS} />
}
