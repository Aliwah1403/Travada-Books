// Feature flags for functionality that exists in the schema/UI but isn't
// ready to ship yet. Flip these when the underlying integration lands.

// Online invoice payments (Paystack, M-Pesa first). Shows the Accept Payments
// section of the invoice settings sheet, the Pay button + balance line on the
// public invoice page, and any other UI driven by `accept_payments`.
export const PAYMENTS_ENABLED = true;

// Serves fake payment data (account, pay options, payment status) so the UI can
// be clicked through without Paystack keys. Flip to false once
// PAYSTACK_SECRET_KEY is set on the edge functions.
export const PAYSTACK_MOCK = false;

// Direct mailbox connections are hidden: Gmail never passed Google's CASA
// assessment (too costly) and Outlook went unused while it cost money to run.
// Receipts come in by forwarding or upload. An org that already has a
// connected account still sees its card to view or disconnect it; no one can
// start a new connection.
export const GMAIL_CONNECT_ENABLED = false;
export const OUTLOOK_CONNECT_ENABLED = false;
