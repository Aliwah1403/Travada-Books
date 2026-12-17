import {
  InboxIcon,
  Link01Icon,
  LockPasswordIcon,
  Mail01Icon,
  Search01Icon,
  SparklesIcon,
  Upload01Icon,
} from "@travada-books/ui/icons"

import { FeaturePage, type FeaturePageContent } from "~/components/feature/feature-page"
import { InboxListMockup } from "~/components/feature/mockups/inbox/inbox-list"
import { ReceiptMatchFragments } from "~/components/feature/mockups/inbox/receipt-match-fragments"
import { ConnectInboxesMockup } from "~/components/feature/mockups/inbox/connect-inboxes"
import { SuggestedMatchMockup } from "~/components/feature/mockups/inbox/suggested-match"
import { INBOX_FAQ_ITEMS } from "~/data/faq"
import { faqPageJsonLd, pageMeta } from "~/lib/seo"

// eslint-disable-next-line react-refresh/only-export-components -- route module convention: meta + default component
export function meta() {
  return [
    ...pageMeta({
      title: "Receipt Capture and Matching — Travada Books",
      description:
        "Forward receipts from any inbox or upload them. Each one is read, matched to its transaction and kept in your Vault to search later.",
      path: "/inbox",
      image: "/og/inbox.png",
    }),
    faqPageJsonLd(INBOX_FAQ_ITEMS),
  ]
}

const CONTENT: FeaturePageContent = {
  eyebrow: { label: "Inbox", icon: InboxIcon },
  title: "Your receipts find you.",
  lede: "A receipt lands in your inbox in March, and by tax time it's nowhere to be found. Forward it to your Travada address and Travada Books pulls it in on its own — no more digging.",
  heroLayout: "floating",
  visual: <ReceiptMatchFragments />,
  rows: [
    {
      label: "Forward",
      icon: Mail01Icon,
      title: "Forward from any inbox, or upload",
      body: "Every organisation gets its own Travada inbox address. Forward receipts there from Gmail, Outlook or any other provider, or set up automatic forwarding, and the PDF attachments come in. You can also drop files straight into the Inbox.",
      visual: <ConnectInboxesMockup />,
    },
    {
      label: "Capture",
      icon: Upload01Icon,
      title: "Receipts, pulled in on their own",
      body: "PDF receipts and supplier invoices that arrive at your Travada inbox address get picked up automatically — no typing anything in yourself.",
      visual: <InboxListMockup />,
    },
    {
      label: "Matching",
      icon: Link01Icon,
      title: "Matched to the transaction",
      body: "When Travada Books is confident it's found the right transaction, it matches the receipt automatically. Where it's less sure, it suggests a match for you to confirm — you're never left guessing which one is right.",
      visual: <SuggestedMatchMockup />,
    },
  ],
  details: [
    {
      title: "Paper receipt? Upload it.",
      body: "Drop a PDF or photo into the Inbox and it's read and matched the same way as a forwarded one.",
      icon: InboxIcon,
    },
    {
      title: "Attachments only",
      body: "Only the PDF attachments on forwarded emails are kept. The email itself isn't stored.",
      icon: LockPasswordIcon,
    },
    {
      title: "Titled for you",
      body: "Each receipt is read and titled automatically when it arrives in your Vault.",
      icon: SparklesIcon,
    },
    {
      title: "Searchable later",
      body: "Find a receipt by its name or by what's actually on the document.",
      icon: Search01Icon,
    },
  ],
  faq: { title: "Inbox questions", items: INBOX_FAQ_ITEMS },
}

export default function InboxRoute() {
  return <FeaturePage content={CONTENT} />
}
