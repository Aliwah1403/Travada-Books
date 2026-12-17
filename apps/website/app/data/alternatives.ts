// Comparison ("alternative to X") pages. One entry per competitor; each page
// is a thin route file (routes/<slug>.tsx) that renders <AlternativePage>
// from components/alternative with its entry from here.
//
// Rules for every entry:
// - Every competitor cell cites at least one source from `sources`, and the
//   Travada cell must match what the app does today (apps/app), not the
//   roadmap. No Travada prices while pricing is undecided.
// - Gmail and Outlook mailbox connections are dropped: receipts come in by
//   forwarding or upload only.
// - When a fact changes, update the row and `lastChecked` together.
// - `published: false` keeps the page noindex, and it must also stay out of
//   CORE_STATIC_PATHS (lib/sitemap.ts) and public/llms.txt. To publish, flip
//   the flag and add the path to both.

export type Status = "yes" | "partly" | "no"

export type Side = { status: Status; note?: string }

/** A competitor cell: what they offer, and which source(s) say so. */
export type CompetitorSide = Side & { sources: string[] }

export type ComparisonRow = { feature: string; them: CompetitorSide; travada: Side }

export type ComparisonGroup = { title: string; rows: ComparisonRow[] }

export type TextItem = { title: string; body: string }

export type MoveStep = {
  title: string
  body: string
  links: { to: string; label: string }[]
}

export type Source = { id: string; label: string; url: string }

export type Alternative = {
  /** Route path without the leading slash, e.g. "zoho-books-alternative". */
  slug: string
  /** The competitor's product name as they write it. */
  name: string
  published: boolean
  lastChecked: string
  meta: { title: string; description: string }
  hero: { eyebrow: string; title: string; lede: string }
  /** Why people look for an alternative, in our words, with sources. */
  context: { title: string; paragraphs: string[]; sources: string[] }
  comparisonLede: string
  comparison: ComparisonGroup[]
  /** Where Travada Books is the better fit. Plain claims only. */
  wins: TextItem[]
  /** Who should stay where they are. Said plainly, before they sign up. */
  stayIf: { lede: string; items: TextItem[] }
  moving: { title: string; lede: string; steps: MoveStep[] }
  sources: Source[]
}

const YES: Side = { status: "yes" }
const NO: Side = { status: "no" }

// ---------------------------------------------------------------------------
// Zoho Books
// ---------------------------------------------------------------------------

const ZOHO_SOURCES: Source[] = [
  { id: "zoho-ke-pricing", label: "Zoho Books Kenya pricing and plan features", url: "https://www.zoho.com/ke/books/pricing/" },
  { id: "zoho-mpesa", label: "Zoho Books help: M-PESA", url: "https://www.zoho.com/ke/books/help/online-payments/m-pesa.html" },
  { id: "zoho-etims", label: "Zoho Books Kenya: eTIMS e-invoicing", url: "https://www.zoho.com/ke/books/e-invoicing/" },
  { id: "zoho-statements", label: "Zoho Books help: adding bank transactions", url: "https://www.zoho.com/ke/books/help/banking/add-transactions.html" },
  { id: "zoho-rules", label: "Zoho Books help: transaction rules", url: "https://www.zoho.com/us/books/help/banking/transaction-rule.html" },
  { id: "zoho-documents", label: "Zoho Books help: Documents", url: "https://www.zoho.com/us/books/help/documents/documents.html" },
  { id: "zoho-quotes", label: "Zoho Books help: converting a quote to an invoice", url: "https://www.zoho.com/books/help/estimate/convert-to-inv.html" },
  { id: "zoho-quote-prefs", label: "Zoho Books help: quote preferences", url: "https://zoho.com/books/help/estimate/preferences.html" },
  { id: "zoho-coa", label: "Zoho Books help: chart of accounts", url: "https://www.zoho.com/ke/books/help/accountant/chart-of-accounts.html" },
  { id: "zoho-accountant", label: "Zoho Books help: Accountant module", url: "https://www.zoho.com/ke/books/help/accountant/accountant.html" },
]

export const ZOHO_BOOKS: Alternative = {
  slug: "zoho-books-alternative",
  name: "Zoho Books",
  published: false,
  lastChecked: "17 December 2026",
  meta: {
    title: "Zoho Books Alternative for Small Businesses — Travada Books",
    description:
      "Zoho Books is full accounting software. If you mostly send invoices and keep receipts, see how Travada Books compares, gaps included.",
  },
  hero: {
    eyebrow: "Zoho Books alternative",
    title: "Looking for a simpler Zoho Books alternative?",
    lede: "Zoho Books is full accounting software, with a chart of accounts, inventory and eTIMS. If your week is invoices, quotes, payments and receipts, Travada Books does that with less to set up. Here's the full comparison, including what we don't have.",
  },
  context: {
    title: "Why people look past Zoho Books",
    paragraphs: [
      "Zoho Books is built for running the whole of a company's accounts. Every organisation gets a chart of accounts grouped into assets, liabilities, equity, income and expenses, and an Accountant module for manual journal entries. That's the right tool when you, or your accountant, keep a full ledger.",
      "Many freelancers and small teams don't. They send invoices, chase what's owed, and need their transactions and receipts in order when tax time comes. For them, a ledger is something to learn before they can do the simple jobs, and some of what they need sits on paid plans: in Kenya, supplier bills, bank feeds and eTIMS start on Standard, and invoicing in more than one currency starts on Professional.",
    ],
    sources: ["zoho-coa", "zoho-accountant", "zoho-ke-pricing"],
  },
  comparisonLede:
    "Zoho Books does more overall. Travada Books covers the everyday jobs and does some of them differently. Yes means it's in the product, partly means there's a limit, and the note says what it is. Plan names are from Zoho Books' Kenya pricing.",
  comparison: [
    {
      title: "Invoicing",
      rows: [
        { feature: "Invoices", them: { status: "yes", sources: ["zoho-ke-pricing"] }, travada: YES },
        { feature: "Recurring invoices", them: { status: "yes", sources: ["zoho-ke-pricing"] }, travada: YES },
        {
          feature: "Automatic payment reminders",
          them: { status: "yes", sources: ["zoho-ke-pricing"] },
          travada: { status: "yes", note: "Sent for you after the due date, once switched on." },
        },
        {
          feature: "Quotes the customer accepts online",
          them: {
            status: "yes",
            note: "Accepted in the customer portal. Can become a draft invoice on its own.",
            sources: ["zoho-quotes", "zoho-quote-prefs"],
          },
          travada: { status: "yes", note: "Accepted from a link, no portal sign-in. Accepting drafts the invoice." },
        },
        {
          feature: "Invoices in other currencies",
          them: { status: "partly", note: "Professional plan and above.", sources: ["zoho-ke-pricing"] },
          travada: YES,
        },
      ],
    },
    {
      title: "Getting paid",
      rows: [
        {
          feature: "M-Pesa payment from the invoice",
          them: {
            status: "partly",
            note: "Kenya edition, KES only. You create your own Safaricom Daraja app and enter its keys.",
            sources: ["zoho-mpesa"],
          },
          travada: {
            status: "yes",
            note: "Through Paystack. Payouts are in KES, to a Kenyan bank or M-Pesa number we check first.",
          },
        },
        {
          feature: "Payment recorded against the invoice",
          them: { status: "yes", note: "Status shows in Zoho Books once paid.", sources: ["zoho-mpesa"] },
          travada: { status: "yes", note: "Marked paid with the M-Pesa receipt code, and added to your transactions." },
        },
      ],
    },
    {
      title: "Transactions",
      rows: [
        {
          feature: "Bank feeds",
          them: { status: "partly", note: "Standard plan and above.", sources: ["zoho-ke-pricing"] },
          travada: { status: "no", note: "You upload statements instead." },
        },
        {
          feature: "Statement import",
          them: { status: "yes", note: "CSV, TSV, OFX, QIF or CAMT.053.", sources: ["zoho-statements"] },
          travada: { status: "yes", note: "PDF or CSV, from any bank or mobile money provider, such as M-Pesa." },
        },
        {
          feature: "PDF statements",
          them: { status: "no", note: "Not among the supported formats.", sources: ["zoho-statements"] },
          travada: YES,
        },
        {
          feature: "Categorising transactions",
          them: {
            status: "yes",
            note: "Through rules you set up, or offered after you categorise one by hand.",
            sources: ["zoho-rules"],
          },
          travada: { status: "yes", note: "A category is suggested for each one, and you can add your own rules." },
        },
        {
          feature: "Bank reconciliation",
          them: { status: "yes", sources: ["zoho-ke-pricing"] },
          travada: { status: "no", note: "Statements are your record. There's no ledger to reconcile against." },
        },
      ],
    },
    {
      title: "Receipts and bills",
      rows: [
        {
          feature: "Receipts by email",
          them: {
            status: "yes",
            note: "A forwarding address for the Documents inbox, with autoscan.",
            sources: ["zoho-documents"],
          },
          travada: { status: "yes", note: "A forwarding address for your Inbox, or upload. Matched to transactions." },
        },
        {
          feature: "Supplier bills",
          them: { status: "partly", note: "Standard plan and above.", sources: ["zoho-ke-pricing"] },
          travada: YES,
        },
      ],
    },
    {
      title: "Accounting and compliance",
      rows: [
        {
          feature: "Chart of accounts and journals",
          them: { status: "yes", sources: ["zoho-coa", "zoho-accountant"] },
          travada: { status: "no", note: "Categories instead of accounts." },
        },
        {
          feature: "KRA eTIMS invoicing",
          them: { status: "partly", note: "Standard plan and above.", sources: ["zoho-etims", "zoho-ke-pricing"] },
          travada: { status: "no", note: "On our roadmap. Use KRA's own tools for now." },
        },
        {
          feature: "Inventory",
          them: { status: "partly", note: "Standard plan and above.", sources: ["zoho-ke-pricing"] },
          travada: NO,
        },
        {
          feature: "Projects and timesheets",
          them: { status: "partly", note: "Professional plan and above.", sources: ["zoho-ke-pricing"] },
          travada: NO,
        },
      ],
    },
    {
      title: "Everything else",
      rows: [
        {
          feature: "Team members",
          them: { status: "yes", note: "One user and one accountant on Free, more on paid plans.", sources: ["zoho-ke-pricing"] },
          travada: YES,
        },
        {
          feature: "Mobile apps",
          them: { status: "yes", note: "iOS and Android.", sources: ["zoho-ke-pricing"] },
          travada: { status: "no", note: "Travada Books runs in the browser." },
        },
        {
          feature: "API",
          them: { status: "partly", note: "Professional plan and above.", sources: ["zoho-ke-pricing"] },
          travada: NO,
        },
      ],
    },
  ],
  wins: [
    {
      title: "No ledger to learn",
      body: "You work with invoices, transactions and categories. There's no chart of accounts or journal to set up before you send your first invoice.",
    },
    {
      title: "PDF statements, M-Pesa included",
      body: "Upload the PDF your bank or M-Pesa gives you. The columns are worked out for you, so you don't convert it to CSV first.",
    },
    {
      title: "M-Pesa without a developer account",
      body: "Add where you want to be paid and we check it. You don't create a Safaricom Daraja app or copy keys across.",
    },
    {
      title: "Quotes answered from a link",
      body: "Your customer accepts or declines from the link you send, without signing in to a portal, and accepting drafts the invoice.",
    },
  ],
  stayIf: {
    lede: "Travada Books won't replace Zoho Books like for like. If any of these matter to you, Zoho Books is likely the better fit today.",
    items: [
      { title: "You need eTIMS in your invoicing", body: "Zoho Books is a KRA-approved eTIMS integrator. Travada Books doesn't submit invoices to eTIMS yet." },
      { title: "Your accountant works in a ledger", body: "If you need journals, a balance sheet or reconciliation against a chart of accounts, you need full accounting software." },
      { title: "You want bank feeds", body: "Nothing syncs from your bank in Travada Books. You upload a statement when you want your transactions updated." },
      { title: "You hold stock or bill by the hour", body: "There's no inventory, project tracking or timesheets in Travada Books." },
      { title: "You run things from your phone", body: "Zoho Books has iOS and Android apps. Travada Books runs in the browser." },
      { title: "You take online payments outside Kenya", body: "Travada Books pays out in KES only for now." },
    ],
  },
  moving: {
    title: "Starting from Zoho Books.",
    lede: "Travada Books doesn't import from Zoho Books directly, so you rebuild from the records you already have. Most of it is a few uploads.",
    steps: [
      {
        title: "Import your statements",
        body: "Download your bank and M-Pesa statements as PDF or CSV and import them. Each transaction comes in with a suggested category. Importing the same file twice doesn't create duplicates.",
        links: [{ to: "/guides/import-a-bank-or-mpesa-statement", label: "Import a statement" }],
      },
      {
        title: "Add your customers",
        body: "There's no customer import yet, so you add them one at a time. Start with the customers you invoice now.",
        links: [{ to: "/guides/add-and-manage-customers", label: "Add customers" }],
      },
      {
        title: "Recreate what's still open",
        body: "Recreate unpaid invoices and set up your recurring invoices again, so reminders and payments work from here.",
        links: [
          { to: "/guides/create-and-send-an-invoice", label: "Create an invoice" },
          { to: "/guides/set-up-a-recurring-invoice", label: "Set up a recurring invoice" },
        ],
      },
      {
        title: "Bring your receipts and files",
        body: "Upload receipts to your Inbox, or forward them to your Inbox address, and they're matched to transactions. Keep old invoice PDFs and reports in your Vault.",
        links: [
          { to: "/guides/forward-receipts-to-your-inbox", label: "Forward or upload receipts" },
          { to: "/guides/store-files-in-the-vault", label: "Use the Vault" },
        ],
      },
    ],
  },
  sources: ZOHO_SOURCES,
}

export const ALTERNATIVES: Alternative[] = [ZOHO_BOOKS]
