import { buttonVariants } from "@travada-books/ui/components/button"
import { ArrowRight01Icon, Cancel01Icon, CheckmarkCircle01Icon } from "@travada-books/ui/icons"
import { cn } from "@travada-books/ui/lib/utils"

import { AppLink } from "~/components/app-link"
import { ClosingCta } from "~/components/home/closing"
import { ARROW_NUDGE, LearnMore } from "~/components/home/shared"
import { Eyebrow } from "~/components/site/eyebrow"
import { Section } from "~/components/site/section"
import { SectionHeading } from "~/components/site/section-heading"
import type { Alternative, Side, Source, Status, TextItem } from "~/data/alternatives"

// Shared layout for every "alternative to X" page (data/alternatives.ts).
// Built from the Midday page's pieces so they read as one family.

const COMPARISON_ID = "comparison"
const SOURCES_ID = "sources"

const INLINE_LINK =
  "text-brand underline underline-offset-2 transition-colors active:opacity-80 fine-hover:text-brand-line"

const STATUS_LABEL: Record<Status, string> = { yes: "Yes", partly: "Partly", no: "No" }

const TABLE_COLUMNS = "sm:grid-cols-[4fr_4fr_4fr]"

function sourceAnchor(id: string) {
  return `source-${id}`
}

function Hero({ alt }: { alt: Alternative }) {
  return (
    <Section innerClassName="py-16 md:py-24">
      <div className="mx-auto flex max-w-3xl flex-col items-center text-center">
        <Eyebrow>{alt.hero.eyebrow}</Eyebrow>
        <h1 className="mt-5 text-5xl font-medium tracking-tight text-balance md:text-6xl">{alt.hero.title}</h1>
        <p className="mt-5 max-w-2xl text-lg text-pretty text-ink-muted">{alt.hero.lede}</p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-4">
          <AppLink
            to="signup"
            location="alternative_page"
            className={cn(buttonVariants({ size: "lg" }), "text-sm", ARROW_NUDGE)}
          >
            Start free <ArrowRight01Icon aria-hidden="true" />
          </AppLink>
          <LearnMore to={`#${COMPARISON_ID}`}>See the comparison</LearnMore>
        </div>
      </div>
    </Section>
  )
}

function SourceRefs({ ids, sources }: { ids: string[]; sources: Source[] }) {
  return (
    <span className="ml-1 inline-flex gap-1 align-baseline">
      {ids.map((id) => {
        const index = sources.findIndex((source) => source.id === id)
        if (index === -1) return null
        return (
          <a
            key={id}
            href={`#${sourceAnchor(id)}`}
            aria-label={`Source: ${sources[index].label}`}
            className="font-mono text-xs text-ink-subtle underline-offset-2 fine-hover:text-brand fine-hover:underline"
          >
            [{index + 1}]
          </a>
        )
      })}
    </span>
  )
}

function Context({ alt }: { alt: Alternative }) {
  return (
    <Section size="sm" tone="canvas">
      <div className="grid gap-4 lg:grid-cols-[5fr_7fr] lg:gap-12">
        <h2 className="text-2xl font-medium tracking-tight text-balance md:text-3xl">{alt.context.title}</h2>
        <div className="flex flex-col gap-4 text-base text-pretty text-ink-muted">
          {alt.context.paragraphs.map((paragraph, index) => (
            <p key={index}>
              {paragraph}
              {index === alt.context.paragraphs.length - 1 ? (
                <SourceRefs ids={alt.context.sources} sources={alt.sources} />
              ) : null}
            </p>
          ))}
        </div>
      </div>
    </Section>
  )
}

// Half-filled disc: Hugeicons has no "partial" mark in our set. The word
// beside it carries the meaning, so nothing here relies on colour alone.
function StatusMark({ status }: { status: Status }) {
  if (status === "yes") return <CheckmarkCircle01Icon className="size-4 shrink-0 text-brand-line" aria-hidden="true" />
  if (status === "no") return <Cancel01Icon className="size-4 shrink-0 text-ink-subtle" aria-hidden="true" />
  return (
    <span
      aria-hidden="true"
      className="size-3.5 shrink-0 rounded-full border border-current bg-[linear-gradient(90deg,currentColor_50%,transparent_50%)] text-brand-line"
    />
  )
}

function SideCell({ name, side, refs }: { name: string; side: Side; refs?: React.ReactNode }) {
  return (
    <div role="cell" className="min-w-0">
      {/* The header row is hidden below sm, so each cell names its own column there. */}
      <span className="mb-1.5 block font-mono text-xs tracking-wide text-ink-subtle uppercase sm:hidden">{name}</span>
      <span className={cn("flex items-center gap-2 text-sm font-medium", side.status === "no" ? "text-ink-muted" : "text-ink")}>
        <StatusMark status={side.status} />
        {STATUS_LABEL[side.status]}
        {side.note ? null : refs}
      </span>
      {side.note ? (
        <p className="mt-1 text-sm text-pretty text-ink-muted">
          {side.note}
          {refs}
        </p>
      ) : null}
    </div>
  )
}

// ARIA table roles on divs rather than <table>: below sm each row reflows into
// a stacked grid, which a real table can't do without losing its semantics.
function ComparisonTable({ alt }: { alt: Alternative }) {
  return (
    <div role="table" aria-label={`${alt.name} and Travada Books compared`} className="mt-10 border border-line bg-panel md:mt-12">
      <div role="rowgroup" className="hidden sm:block">
        <div role="row" className={cn("grid gap-x-6 bg-canvas px-6 py-3", TABLE_COLUMNS)}>
          <span role="columnheader" className="font-mono text-xs tracking-wide text-ink-muted uppercase">Feature</span>
          <span role="columnheader" className="font-mono text-xs tracking-wide text-ink-muted uppercase">{alt.name}</span>
          <span role="columnheader" className="font-mono text-xs tracking-wide text-ink-muted uppercase">Travada Books</span>
        </div>
      </div>
      {alt.comparison.map((group) => (
        <div role="rowgroup" key={group.title}>
          <div role="row" className="border-t border-line bg-canvas px-4 py-3 first:border-t-0 sm:px-6">
            <span role="cell" aria-colspan={3} className="text-sm font-medium text-ink">{group.title}</span>
          </div>
          {group.rows.map((row) => (
            <div
              role="row"
              key={row.feature}
              className={cn("grid grid-cols-2 gap-x-4 gap-y-3 border-t border-line px-4 py-4 sm:gap-x-6 sm:px-6", TABLE_COLUMNS)}
            >
              <span role="rowheader" className="col-span-2 min-w-0 text-sm font-medium text-ink sm:col-span-1">
                {row.feature}
              </span>
              <SideCell name={alt.name} side={row.them} refs={<SourceRefs ids={row.them.sources} sources={alt.sources} />} />
              <SideCell name="Travada Books" side={row.travada} />
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}

function Comparison({ alt }: { alt: Alternative }) {
  return (
    <Section size="md" id={COMPARISON_ID} className="scroll-mt-16">
      <SectionHeading eyebrow={<Eyebrow>Comparison</Eyebrow>} title="Feature by feature." lede={alt.comparisonLede} />
      <ComparisonTable alt={alt} />
      <p className="mt-4 text-sm text-pretty text-ink-subtle">
        Last checked: {alt.lastChecked}. The {alt.name} column comes from {alt.name}&rsquo;s own website and help pages,
        listed under{" "}
        <a href={`#${SOURCES_ID}`} className={INLINE_LINK}>
          sources
        </a>
        , and the Travada Books column from our own product.
      </p>
    </Section>
  )
}

function ItemGrid({ items }: { items: TextItem[] }) {
  return (
    <ul className="mt-10 grid gap-px border border-line bg-line sm:grid-cols-2 lg:grid-cols-3 md:mt-12">
      {items.map((item) => (
        <li key={item.title} className="bg-panel p-6">
          <h3 className="text-base font-medium text-ink">{item.title}</h3>
          <p className="mt-1.5 text-sm text-pretty text-ink-muted">{item.body}</p>
        </li>
      ))}
      {/* Hairline grid: fill the last cells so a row never shows a bare gap. */}
      {items.length % 2 === 1 ? <li aria-hidden="true" className="hidden bg-panel sm:block lg:hidden" /> : null}
      {items.length % 3 !== 0
        ? Array.from({ length: 3 - (items.length % 3) }, (_, index) => (
            <li key={`fill-${index}`} aria-hidden="true" className="hidden bg-panel lg:block" />
          ))
        : null}
    </ul>
  )
}

function Wins({ alt }: { alt: Alternative }) {
  return (
    <Section size="md" tone="canvas">
      <SectionHeading
        eyebrow={<Eyebrow>Where it fits</Eyebrow>}
        title="What Travada Books does differently."
        lede="Not more features. Fewer steps for the jobs you do every week."
      />
      <ItemGrid items={alt.wins} />
    </Section>
  )
}

function StayIf({ alt }: { alt: Alternative }) {
  return (
    <Section size="md">
      <SectionHeading
        eyebrow={<Eyebrow>Gaps</Eyebrow>}
        title={`When to stay with ${alt.name}.`}
        lede={alt.stayIf.lede}
      />
      <ItemGrid items={alt.stayIf.items} />
    </Section>
  )
}

function Moving({ alt }: { alt: Alternative }) {
  return (
    <Section size="md" tone="canvas">
      <SectionHeading eyebrow={<Eyebrow>Moving over</Eyebrow>} title={alt.moving.title} lede={alt.moving.lede} />
      <ol className="mt-10 flex flex-col border border-line bg-panel md:mt-12">
        {alt.moving.steps.map((step, index) => (
          <li
            key={step.title}
            className="grid gap-4 border-t border-line p-6 first:border-t-0 lg:grid-cols-[5fr_7fr] lg:gap-10"
          >
            <h3 className="text-base font-medium text-ink">
              <span className="mr-2 font-mono text-sm text-ink-subtle">{index + 1}</span>
              {step.title}
            </h3>
            <div className="flex min-w-0 flex-col items-start gap-3">
              <p className="text-sm text-pretty text-ink-muted">{step.body}</p>
              <div className="flex flex-wrap gap-x-5 gap-y-1">
                {step.links.map((link) => (
                  <LearnMore key={link.to} to={link.to}>
                    {link.label}
                  </LearnMore>
                ))}
              </div>
            </div>
          </li>
        ))}
      </ol>
    </Section>
  )
}

function Sources({ alt }: { alt: Alternative }) {
  return (
    <Section size="sm" id={SOURCES_ID} className="scroll-mt-16">
      <h2 className="text-lg font-medium text-ink">Sources</h2>
      <p className="mt-1.5 text-sm text-pretty text-ink-muted">
        Checked on {alt.lastChecked}. {alt.name} changes its plans and features, so check its own site before you decide.
        If something here is out of date, tell us and we&rsquo;ll fix it.
      </p>
      <ol className="mt-4 flex flex-col gap-1.5 text-sm">
        {alt.sources.map((source, index) => (
          <li key={source.id} id={sourceAnchor(source.id)} className="scroll-mt-16 text-ink-muted">
            <span className="mr-2 font-mono text-xs text-ink-subtle">[{index + 1}]</span>
            <a href={source.url} target="_blank" rel="noreferrer" className={INLINE_LINK}>
              {source.label}
            </a>
          </li>
        ))}
      </ol>
    </Section>
  )
}

export function AlternativePage({ alt }: { alt: Alternative }) {
  return (
    <>
      <Hero alt={alt} />
      <Context alt={alt} />
      <Comparison alt={alt} />
      <Wins alt={alt} />
      <StayIf alt={alt} />
      <Moving alt={alt} />
      <ClosingCta />
      <Sources alt={alt} />
    </>
  )
}
