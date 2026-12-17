import { task, logger, metadata, tasks } from "@trigger.dev/sdk";
import Papa from "papaparse";
import { z } from "zod";
import { createHash } from "crypto";
import { supabase } from "../lib/supabase";
import { enrichTransactionsTask } from "./enrich-transactions";
import { mapCsvRow, resolveCsvFormats, type CsvFormats } from "@travada-books/core";

// ─── Schema ───────────────────────────────────────────────────────────────────

const MappingSchema = z.object({
  date: z.string().optional(),
  description: z.string().optional(),
  amount: z.string().optional(),
  debit_column: z.string().optional(),
  credit_column: z.string().optional(),
  type: z.string().optional(),
  counterparty: z.string().optional(),
  reference: z.string().optional(),
  notes: z.string().optional(),
  currency: z.string().optional(),
  amount_sign: z.boolean().optional(),
  date_order: z.enum(["dmy", "mdy"]).optional(),
});

type CsvMapping = z.infer<typeof MappingSchema>;

type ParsedRow = {
  id: string;
  internal_id: string;
  date: string;
  name: string;
  counterparty_name?: string;
  amount: number;
  currency: string;
  type: "income" | "expense";
  reference_number?: string;
  note?: string;
};

// ─── Row mapping ──────────────────────────────────────────────────────────────

function generateInternalId(
  orgId: string,
  date: string,
  amount: number,
  description: string,
  reference: string | undefined,
  rowIndex: number,
): string {
  // Use reference number if available (bank-unique identifier)
  const key = reference?.trim()
    ? `${orgId}:ref:${reference.trim()}`
    : `${orgId}:${date}:${amount.toFixed(2)}:${description.toLowerCase().trim().slice(0, 50)}:${rowIndex}`;
  return createHash("sha256").update(key).digest("hex").slice(0, 32);
}

function mapRow(
  raw: Record<string, string>,
  mapping: CsvMapping,
  defaultCurrency: string,
  formats: CsvFormats,
  orgId: string,
  rowIndex: number,
): ParsedRow | null {
  const row = mapCsvRow(raw, mapping, defaultCurrency, formats);
  if (!row) return null;
  return {
    id: crypto.randomUUID(),
    internal_id: generateInternalId(orgId, row.date, row.amount, row.name, row.reference_number, rowIndex),
    ...row,
  };
}

// ─── Task ─────────────────────────────────────────────────────────────────────

export const importCsvTask = task({
  id: "import-csv",
  maxDuration: 1800,
  retry: { maxAttempts: 2 },

  run: async (payload: {
    filePath: string;
    mapping: CsvMapping;
    orgId: string;
    userId: string;
    defaultCurrency: string;
    rowCount: number;
  }) => {
    const { filePath, mapping, orgId, userId, defaultCurrency, rowCount } = payload;

    metadata.set("status", "downloading");
    metadata.set("total", rowCount);
    metadata.set("imported", 0);

    if (!filePath.startsWith(`${orgId}/capture/`) || filePath.includes("..")) {
      throw new Error(`Invalid filePath for org ${orgId}`);
    }

    // 1. Download CSV from vault
    logger.log("Downloading CSV from vault", { filePath });
    const { data: fileData, error: dlError } = await supabase.storage
      .from("vault")
      .download(filePath);

    if (dlError || !fileData) throw new Error(`Failed to download CSV: ${dlError?.message}`);

    const content = await fileData.text();

    // 2. Parse all rows
    metadata.set("status", "parsing");
    const parsed = Papa.parse<Record<string, string>>(content, {
      header: true,
      skipEmptyLines: true,
    });

    const rawRows = parsed.data;
    logger.log("CSV parsed", { total: rawRows.length, errors: parsed.errors.length });

    // 3. Map rows to transaction shape
    const formats = resolveCsvFormats(rawRows, mapping);
    logger.log("CSV formats", { ...formats });
    const rows: ParsedRow[] = rawRows
      .map((r, idx) => mapRow(r, mapping, defaultCurrency, formats, orgId, idx))
      .filter((r) => r !== null) as ParsedRow[];

    const skipped = rawRows.length - rows.length;
    if (skipped > 0) logger.warn("Skipped rows with missing date/amount", { skipped });

    // 4. Fetch org base currency and exchange rates for all unique currencies
    const { data: orgData } = await supabase
      .from("organizations")
      .select("base_currency")
      .eq("id", orgId)
      .single();
    const baseCurrency = orgData?.base_currency ?? defaultCurrency;

    const uniqueCurrencies = [...new Set(rows.map((r) => r.currency))];
    const rateMap = new Map<string, number>();
    const missingRatePairs: string[] = [];
    for (const currency of uniqueCurrencies) {
      if (currency === baseCurrency) {
        rateMap.set(currency, 1);
      } else {
        const { data: rateRow } = await supabase
          .from("exchange_rates")
          .select("rate")
          .eq("base", currency)
          .eq("target", baseCurrency)
          .single();
        if (rateRow) {
          rateMap.set(currency, Number(rateRow.rate));
        } else {
          missingRatePairs.push(`${currency} -> ${baseCurrency}`);
        }
      }
    }
    // Defaulting to a 1:1 rate here would silently misreport foreign-currency
    // amounts as base-currency amounts in every dashboard aggregation (they
    // all read base_amount as the money basis). Fail the whole import instead.
    if (missingRatePairs.length > 0) {
      throw new Error(
        `Missing exchange rate for: ${missingRatePairs.join(", ")}. Import aborted to avoid recording incorrect converted amounts.`,
      );
    }

    // 5. Upsert in batches — internal_id deduplicates re-imports
    metadata.set("status", "importing");
    const INSERT_BATCH = 500;
    let inserted = 0;

    for (let i = 0; i < rows.length; i += INSERT_BATCH) {
      const batch = rows.slice(i, i + INSERT_BATCH).map((row) => {
        const rate = rateMap.get(row.currency) ?? 1;
        return {
          id: row.id,
          internal_id: row.internal_id,
          org_id: orgId,
          created_by: userId,
          date: row.date,
          name: row.name,
          counterparty_name: row.counterparty_name ?? null,
          amount: row.amount,
          currency: row.currency,
          base_amount: Math.round(row.amount * rate * 10000) / 10000,
          base_currency: baseCurrency,
          type: row.type,
          status: "completed",
          reference_number: row.reference_number ?? null,
          note: row.note ?? null,
          recurring: false,
          internal: false,
          manual: true,
        };
      });

      // ignoreDuplicates: true — skip existing rows, don't overwrite categories
      const { error } = await supabase.from("transactions").upsert(batch, {
        onConflict: "internal_id",
        ignoreDuplicates: true,
      });
      if (error) throw new Error(`Upsert batch failed: ${error.message}`);

      inserted += batch.length;
      metadata.set("imported", inserted);
      logger.log("Batch upserted", { inserted, total: rows.length });
    }

    // 6. Enrich — merchant name extraction + categorization (Gemini 2.5 Flash Lite, batch 50)
    metadata.set("status", "categorizing");
    logger.log("Enriching transactions", { count: rows.length });
    // triggerAndWait RESOLVES with { ok: false } on child failure rather than
    // throwing, so this result must be inspected. The rows are already imported
    // and the import itself still succeeded — but a failed enrichment means no
    // categories, no embeddings, and (since batch-match-inbox fires at the end
    // of enrichment) no inbox matching for any of them. Surface it loudly.
    const enrichResult = await enrichTransactionsTask.triggerAndWait({
      transactionIds: rows.map((r) => r.id),
      orgId,
    });
    if (!enrichResult.ok) {
      logger.error("Enrichment failed — transactions imported but uncategorized and unmatched", {
        orgId,
        count: rows.length,
        error: String(enrichResult.error),
      });
    }

    // 7. Classify the import file as a Capture document
    const { data: captureDoc } = await supabase
      .from("documents")
      .select("id, content_type")
      .eq("file_path", filePath)
      .single();

    if (captureDoc) {
      await tasks.trigger("classify-document", {
        documentId: captureDoc.id,
        filePath,
        contentType: captureDoc.content_type ?? "text/csv",
        orgId,
      });
    }

    metadata.set("status", "done");
    logger.log("Import complete", { imported: inserted, skipped, orgId });

    return { imported: inserted, skipped };
  },
});
