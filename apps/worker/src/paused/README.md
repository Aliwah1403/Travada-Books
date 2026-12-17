# Paused tasks

Tasks here are not deployed: `trigger.config.ts` only scans `src/trigger`.

- `sync-inbox-accounts` (6-hourly cron) and `sync-inbox-account` were the
  Gmail/Outlook mailbox sync. Mailbox connections were dropped on
  2026-12-17 (cost), so they were taken out of Trigger.dev. Receipts now
  arrive by forwarding to the org's inbox address or by upload.
  The sync code is still in `src/lib/inbox/`. To bring it back, move both
  files to `src/trigger/` and redeploy.
