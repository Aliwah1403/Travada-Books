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
      title: "Inbox — Travada Books",
      description:
        "Forward receipts from any inbox, or upload them, and they're read for you, matched to the transaction they belong to, and kept in your Vault where you can search them later.",
      path: "/inbox",
      image: "/og/inbox.png",
    }),
    faqPageJsonLd(INBOX_FAQ_ITEMS),
  ]
}

const CONTENT: FeaturePageContent = {
  eyebrow: { label: "Inbox", icon: InboxIcon },
  title: "Your receipts find you.",
  lede: "A receipt lands in your inbox in March, and by tax time it's nowhere to be found. Forward it to your Travada address and Travada Books takes it from there — no more digging.",
  heroLayout: "floating",
  visual: <ReceiptMatchFragments />,
  rows: [
    {
      label: "Forward",
      icon: Mail01Icon,
      title: "Forward from any inbox, or upload",
      body: "Every business gets its own Travada inbox address. Forward receipts to it from Gmail, Outlook or anywhere else, or set up automatic forwarding for a supplier. Travada Books never needs access to your mailbox. Paper receipt? Upload a photo.",
      visual: <ConnectInboxesMockup />,
    },
    {
      label: "Capture",
      icon: Upload01Icon,
      title: "Receipts, pulled in on their own",
      body: "Receipts and supplier invoices that arrive at your Travada inbox address are picked up and read automatically — the amount, date, currency and sender, ready to match.",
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
      title: "Upload what you already have",
      body: "Drop in PDFs or photos of paper receipts, and they're read and matched the same way as forwarded ones.",
      icon: Upload01Icon,
    },
    {
      title: "No mailbox access",
      body: "Travada Books only sees what you forward to it, and keeps the attachments, not the email.",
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
