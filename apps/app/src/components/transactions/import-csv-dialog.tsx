import { useState, useRef, useEffect, useMemo } from "react";
import Papa from "papaparse";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@travada-books/ui/components/dialog";
import { Button } from "@travada-books/ui/components/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@travada-books/ui/components/select";
import {
  Upload01Icon,
  Alert02Icon,
} from "@travada-books/ui/icons";
import { Spokes } from "@travada-books/ui/components/spokes";
import { cn } from "@travada-books/ui/lib/utils";
import { useAuth } from "@/contexts/auth-context";
import { useInvalidateTransactionQueries } from "@/hooks/use-invalidate-transaction-queries";
import { suggestCsvMapping, type CsvMapping } from "@/lib/queries/ai";
import {
  detectCsvFormats,
  mapCsvRow,
  parseCsvAmount,
  parseCsvDate,
  type CsvFormats,
  type CsvImportRow,
  type DateOrder,
} from "@travada-books/core";
import { supabase } from "@/lib/supabase";
import { uploadFileForImport } from "@/lib/queries/vault";
import { showImportProgressToast } from "./import-progress-toast";

type ImportTab = "csv" | "pdf";

// ─── Types ────────────────────────────────────────────────────────────────────

// Parsing lives in @travada-books/core (csv-import.ts) so this preview and the
// import-csv worker task read every row the same way.
function buildRows(
  rawRows: Record<string, string>[],
  mapping: CsvMapping,
  defaultCurrency: string,
  formats: CsvFormats,
): CsvImportRow[] {
  return rawRows
    .map((raw) => mapCsvRow(raw, mapping, defaultCurrency, formats))
    .filter((r): r is CsvImportRow => r !== null);
}

// ─── Mapping row ──────────────────────────────────────────────────────────────

const NONE = "__none__";

type FieldType = "date" | "amount" | "text";

function MappingRow({
  systemLabel,
  csvValue,
  headers,
  suggesting,
  onChange,
  firstRow,
  fieldType,
  inverted,
  dateOrder,
}: {
  systemLabel: string;
  csvValue: string | undefined;
  headers: string[];
  suggesting: boolean;
  onChange: (val: string | undefined) => void;
  firstRow?: Record<string, string>;
  fieldType?: FieldType;
  inverted?: boolean;
  dateOrder?: DateOrder;
}) {
  const rawPreview =
    csvValue && firstRow ? (firstRow[csvValue]?.trim() ?? "") : null;

  let preview: { ok: boolean; display: string } | null = null;
  if (rawPreview !== null && rawPreview !== "" && fieldType) {
    if (fieldType === "date") {
      const parsed = parseCsvDate(rawPreview, dateOrder);
      preview =
        parsed ?
          { ok: true, display: parsed }
        : { ok: false, display: `Can't parse "${rawPreview}"` };
    } else if (fieldType === "amount") {
      const parsed = parseCsvAmount(rawPreview);
      if (parsed === null) {
        preview = { ok: false, display: `Can't parse "${rawPreview}"` };
      } else {
        const final = inverted ? -parsed : parsed;
        const sign = final >= 0 ? "+" : "";
        preview = { ok: true, display: `${sign}${final.toFixed(2)}` };
      }
    } else {
      preview =
        rawPreview ? { ok: true, display: rawPreview.slice(0, 50) } : null;
    }
  }

  return (
    <div className='flex flex-col gap-1'>
      <div className='grid grid-cols-[1fr_auto_1fr] items-center gap-3'>
        <Select
          value={csvValue ?? NONE}
          onValueChange={(v) => onChange(v === NONE ? undefined : v)}
          disabled={suggesting}
        >
          <SelectTrigger className='h-9 text-xs w-full'>
            {suggesting ?
              <span className='flex items-center gap-1.5 text-muted-foreground'>
                <Spokes className='h-[11px] w-[11px]' />
                Analyzing…
              </span>
            : <SelectValue placeholder='Select column' />}
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NONE} className='text-xs text-muted-foreground'>
              — not mapped —
            </SelectItem>
            {headers.map((h) => (
              <SelectItem key={h} value={h} className='text-xs'>
                {h}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span className='text-muted-foreground text-xs select-none'>→</span>
        <div className='h-9 flex items-center rounded-md border border-dashed px-3 text-xs text-muted-foreground bg-muted/30'>
          {systemLabel}
        </div>
      </div>
      {preview && (
        <div
          className={cn(
            "flex items-center gap-1 pl-1 text-[10px]",
            preview.ok ? "text-muted-foreground" : "text-destructive",
          )}
        >
          {!preview.ok && <Alert02Icon size={10} className='shrink-0' />}
          <span className='truncate'>{preview.display}</span>
        </div>
      )}
    </div>
  );
}

// ─── Main dialog ──────────────────────────────────────────────────────────────

interface ImportCsvDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Preloaded file — e.g. dropped on the transactions page before the dialog opened. */
  initialFile?: File | null;
}

export function ImportCsvDialog({ open, onOpenChange, initialFile }: ImportCsvDialogProps) {
  const { orgId, org } = useAuth();
  const invalidateTransactionQueries = useInvalidateTransactionQueries();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);

  const [tab, setTab] = useState<ImportTab>("csv");

  // CSV state
  const [file, setFile] = useState<File | null>(null);
  const [fileName, setFileName] = useState("");
  const [headers, setHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<Record<string, string>[]>([]);
  const [mapping, setMapping] = useState<CsvMapping>({});
  const [suggesting, setSuggesting] = useState(false);
  const [confirming, setConfirming] = useState(false);

  // PDF state
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pdfConfirming, setPdfConfirming] = useState(false);

  const defaultCurrency = org?.base_currency ?? "KES";
  const hasFile = file !== null && headers.length > 0;
  const firstRow = rawRows[0];

  // Date order and decimal separator, worked out from the whole file. The
  // user's choice of date order wins; it's sent to the worker in the mapping.
  const detected = useMemo(() => detectCsvFormats(rawRows, mapping), [rawRows, mapping]);
  const formats: CsvFormats = {
    dateOrder: mapping.date_order ?? detected.dateOrder ?? "dmy",
    decimal: detected.decimal ?? undefined,
  };
  const hasAmbiguousDates = useMemo(
    () =>
      !!mapping.date &&
      rawRows.some((r) => {
        const m = (r[mapping.date!] ?? "").trim().split(/\s+/)[0].match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.]\d{2,4}$/);
        return !!m && m[1] !== m[2] && Number(m[1]) <= 12 && Number(m[2]) <= 12;
      }),
    [rawRows, mapping.date],
  );
  const firstImported = firstRow ? mapCsvRow(firstRow, mapping, defaultCurrency, formats) : null;

  function reset() {
    setFile(null);
    setFileName("");
    setHeaders([]);
    setRawRows([]);
    setMapping({});
    setSuggesting(false);
    setConfirming(false);
    setPdfFile(null);
    setPdfConfirming(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (pdfInputRef.current) pdfInputRef.current.value = "";
  }

  function handleClose(o: boolean) {
    if (!o) reset();
    onOpenChange(o);
  }

  function loadCsvFile(picked: File) {
    const isCsv =
      picked.type === "text/csv" || picked.name.toLowerCase().endsWith(".csv");
    if (!isCsv) {
      toast.error("Please select a CSV file.");
      return;
    }

    setFile(picked);
    setFileName(picked.name);

    Papa.parse<Record<string, string>>(picked, {
      header: true,
      skipEmptyLines: true,
      complete: async (results) => {
        const hdrs = results.meta.fields ?? [];
        const rows = results.data as Record<string, string>[];
        setHeaders(hdrs);
        setRawRows(rows);

        setSuggesting(true);
        try {
          const suggested = await suggestCsvMapping(hdrs, rows.slice(0, 5));
          setMapping(suggested);
        } catch {
          // silent — user maps manually
        } finally {
          setSuggesting(false);
        }
      },
    });
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0];
    if (!picked) return;
    reset();
    loadCsvFile(picked);
  }

  // Preload a file dropped on the transactions page before this dialog was opened.
  useEffect(() => {
    if (!open || !initialFile) return;
    reset();
    setTab("csv");
    loadCsvFile(initialFile);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialFile]);

  async function handleConfirm() {
    if (!orgId || !file) return;
    const previewRows = buildRows(rawRows, mapping, defaultCurrency, formats);
    if (previewRows.length === 0) {
      toast.error("No valid rows found. Check your column mapping.");
      return;
    }

    setConfirming(true);
    try {
      const filePath = await uploadFileForImport(orgId, file);
      const { data, error } = await supabase.functions.invoke<{
        runId: string;
        publicToken?: string;
      }>("trigger-csv-import", {
        body: {
          filePath,
          mapping: { ...mapping, date_order: formats.dateOrder },
          defaultCurrency,
          rowCount: previewRows.length,
        },
      });
      if (error) throw error;

      handleClose(false);

      if (data?.runId && data.publicToken) {
        showImportProgressToast({
          runId: data.runId,
          publicToken: data.publicToken,
          orgId,
          rowCount: previewRows.length,
        });
      } else {
        // Fallback if realtime token unavailable
        toast.success(
          `Importing ${previewRows.length} transactions in the background.`,
          { duration: 6000 },
        );
        setTimeout(() => {
          invalidateTransactionQueries();
        }, 8000);
      }
    } catch (err) {
      const msg = err instanceof Error && !err.message.includes("non-2xx")
        ? err.message
        : "Import failed. Please try again.";
      toast.error(msg);
    } finally {
      setConfirming(false);
    }
  }

  function setField<K extends keyof CsvMapping>(key: K, val: CsvMapping[K]) {
    setMapping((m) => ({ ...m, [key]: val }));
  }

  function handlePdfChange(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0];
    if (!picked) return;
    if (
      !picked.name.toLowerCase().endsWith(".pdf") &&
      picked.type !== "application/pdf"
    ) {
      toast.error("Please select a PDF file.");
      return;
    }
    setPdfFile(picked);
  }

  async function handlePdfConfirm() {
    if (!orgId || !pdfFile) return;
    setPdfConfirming(true);
    try {
      const filePath = await uploadFileForImport(orgId, pdfFile);
      const { data, error } = await supabase.functions.invoke<{
        runId: string;
        publicToken?: string;
      }>("trigger-pdf-import", { body: { filePath, defaultCurrency } });
      if (error) throw error;

      handleClose(false);

      if (data?.runId && data.publicToken) {
        showImportProgressToast({
          runId: data.runId,
          publicToken: data.publicToken,
          orgId,
          rowCount: 0,
        });
      } else {
        toast.success("Importing transactions in the background.", {
          duration: 6000,
        });
        setTimeout(() => {
          invalidateTransactionQueries();
        }, 30_000);
      }
    } catch (err) {
      const msg = err instanceof Error && !err.message.includes("non-2xx")
        ? err.message
        : "Import failed. Please try again.";
      toast.error(msg);
    } finally {
      setPdfConfirming(false);
    }
  }

  const canConfirm = !suggesting && !!mapping.date;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-3xl" showCloseButton>
        <DialogHeader>
          <DialogTitle className='text-sm font-medium'>
            {tab === "pdf" ?
              "Import transactions"
            : hasFile ?
              "Map columns"
            : "Import transactions"}
          </DialogTitle>
        </DialogHeader>

        {/* ── Tab switcher ── */}
        {!hasFile && (
          <div className='flex gap-1 rounded-lg bg-muted p-1'>
            <button
              type='button'
              onClick={() => {
                setTab("csv");
                reset();
              }}
              className={cn(
                "flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                tab === "csv" ?
                  "bg-background text-foreground shadow-sm"
                : "text-muted-foreground fine-hover:text-foreground",
              )}
            >
              CSV file
            </button>
            <button
              type='button'
              onClick={() => {
                setTab("pdf");
                reset();
              }}
              className={cn(
                "flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                tab === "pdf" ?
                  "bg-background text-foreground shadow-sm"
                : "text-muted-foreground fine-hover:text-foreground",
              )}
            >
              PDF File
            </button>
          </div>
        )}

        {/* ── PDF import panel ── */}
        {tab === "pdf" && (
          <div className='flex flex-col gap-4'>
            {!pdfFile ?
              <div className='flex flex-col items-center gap-4 py-8'>
                <div className='flex size-14 items-center justify-center rounded-full bg-muted'>
                  <Upload01Icon size={22} className='text-muted-foreground' />
                </div>
                <div className='text-center'>
                  <p className='text-xs font-medium'>Select your PDF</p>
                  <p className='mt-1 text-[11px] text-muted-foreground max-w-[260px] mx-auto leading-relaxed'>
                    Travada Books will automatically extract all transactions
                    using AI — no column mapping needed
                  </p>
                </div>
                <input
                  ref={pdfInputRef}
                  type='file'
                  accept='.pdf,application/pdf'
                  className='hidden'
                  onChange={handlePdfChange}
                />
                <Button
                  className='h-9'
                  onClick={() => pdfInputRef.current?.click()}
                >
                  Choose PDF
                </Button>
              </div>
            : <div className='flex flex-col gap-4'>
                <div className='flex items-center gap-3 rounded-lg border bg-muted/30 px-3 py-2.5'>
                  <div className='flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-[10px] font-bold text-muted-foreground'>
                    PDF
                  </div>
                  <div className='min-w-0 flex-1'>
                    <p className='truncate text-xs font-medium'>
                      {pdfFile.name}
                    </p>
                    <p className='text-[11px] text-muted-foreground'>
                      {(pdfFile.size / 1024).toFixed(0)} KB
                    </p>
                  </div>
                </div>

                <div className='rounded-md border border-dashed px-3 py-2.5'>
                  <p className='text-[11px] text-muted-foreground leading-relaxed'>
                    Large statements may take up to 60 seconds. Transactions
                    will appear in real time as they're imported.
                  </p>
                </div>

                <div className='flex flex-col gap-2'>
                  <Button
                    className='h-10 w-full'
                    disabled={pdfConfirming}
                    onClick={handlePdfConfirm}
                  >
                    {pdfConfirming ? "Uploading…" : "Import statement"}
                  </Button>
                  <button
                    type='button'
                    className='text-xs text-muted-foreground fine-hover:text-foreground transition-colors py-1'
                    onClick={() => {
                      setPdfFile(null);
                      if (pdfInputRef.current) pdfInputRef.current.value = "";
                    }}
                  >
                    Choose another file
                  </button>
                  <input
                    ref={pdfInputRef}
                    type='file'
                    accept='.pdf,application/pdf'
                    className='hidden'
                    onChange={handlePdfChange}
                  />
                </div>
              </div>
            }
          </div>
        )}

        {/* ── CSV: No file yet ── */}
        {tab === "csv" && !hasFile && (
          <div className='flex flex-col items-center gap-4 py-8'>
            <div className='flex size-14 items-center justify-center rounded-full bg-muted'>
              <Upload01Icon size={22} className='text-muted-foreground' />
            </div>
            <div className='text-center'>
              <p className='text-xs font-medium'>Select a CSV file to import</p>
              <p className='mt-1 text-[11px] text-muted-foreground'>
                Export your bank transactions as CSV and import here
              </p>
            </div>
            <input
              ref={fileInputRef}
              type='file'
              accept='.csv,text/csv'
              className='hidden'
              onChange={handleFileChange}
            />
            <Button
              className='h-9'
              onClick={() => fileInputRef.current?.click()}
            >
              Choose file
            </Button>
          </div>
        )}

        {/* ── Column mapping ── */}
        {hasFile && (
          <div className='flex flex-col gap-5'>
            <p className='text-[11px] text-muted-foreground'>
              We've mapped each column automatically — review and confirm before
              importing.
            </p>

            <div className='grid grid-cols-[1fr_auto_1fr] gap-3 text-[11px] font-medium text-muted-foreground uppercase tracking-wide'>
              <span>CSV Data column</span>
              <span />
              <span>Travada Books column</span>
            </div>

            <div className='flex flex-col gap-3'>
              <MappingRow
                systemLabel='Date'
                csvValue={mapping.date}
                headers={headers}
                suggesting={suggesting}
                onChange={(v) => setField("date", v)}
                firstRow={firstRow}
                fieldType='date'
                dateOrder={formats.dateOrder}
              />
              <MappingRow
                systemLabel='Description'
                csvValue={mapping.description}
                headers={headers}
                suggesting={suggesting}
                onChange={(v) => setField("description", v)}
                firstRow={firstRow}
                fieldType='text'
              />
              <MappingRow
                systemLabel='Reference'
                csvValue={mapping.reference}
                headers={headers}
                suggesting={suggesting}
                onChange={(v) => setField("reference", v)}
                firstRow={firstRow}
                fieldType='text'
              />
              <MappingRow
                systemLabel='Currency'
                csvValue={mapping.currency}
                headers={headers}
                suggesting={suggesting}
                onChange={(v) => setField("currency", v)}
                firstRow={firstRow}
                fieldType='text'
              />
            </div>

            {hasAmbiguousDates && (
              <div className='flex flex-col gap-1'>
                <div className='grid grid-cols-[1fr_auto_1fr] items-center gap-3'>
                  <Select
                    value={formats.dateOrder}
                    onValueChange={(v) => setField("date_order", v as DateOrder)}
                    disabled={suggesting}
                  >
                    <SelectTrigger className='h-9 text-xs w-full'>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value='dmy' className='text-xs'>
                        Day first (31/12/2026)
                      </SelectItem>
                      <SelectItem value='mdy' className='text-xs'>
                        Month first (12/31/2026)
                      </SelectItem>
                    </SelectContent>
                  </Select>
                  <span className='text-muted-foreground text-xs select-none'>→</span>
                  <div className='h-9 flex items-center rounded-md border border-dashed px-3 text-xs text-muted-foreground bg-muted/30'>
                    Date order
                  </div>
                </div>
                <p
                  className={cn(
                    "pl-1 text-[10px]",
                    mapping.date_order || detected.dateOrder ? "text-muted-foreground" : "text-destructive",
                  )}
                >
                  {mapping.date_order ?
                    "Set by you."
                  : detected.dateOrder ?
                    "Worked out from the dates in your file."
                  : "Your file doesn't show which comes first. Check this before importing."}
                </p>
              </div>
            )}

            <div
              className={cn(
                "flex items-center gap-1 text-[11px]",
                firstImported || suggesting ? "text-muted-foreground" : "text-destructive",
              )}
            >
              {!firstImported && !suggesting && <Alert02Icon size={11} className='shrink-0' />}
              <span className='truncate'>
                {suggesting ?
                  `${fileName} · ${rawRows.length} rows`
                : firstImported ?
                  `First row imports as ${firstImported.date} · ${firstImported.name} · ${
                    firstImported.type === "income" ? "+" : "−"
                  }${firstImported.amount.toLocaleString(undefined, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })} ${firstImported.currency}`
                : "The first row can't be read. Check the column mapping."}
              </span>
            </div>
            <p className='text-[11px] text-muted-foreground'>
              {fileName} · {rawRows.length} rows
            </p>

            <div className='flex flex-col gap-2'>
              <Button
                className='h-10 w-full'
                disabled={!canConfirm || confirming}
                onClick={handleConfirm}
              >
                {confirming ?
                  "Importing…"
                : suggesting ?
                  "Mapping...."
                : "Confirm import"}
              </Button>
              <button
                type='button'
                className='text-xs text-muted-foreground fine-hover:text-foreground transition-colors py-1'
                onClick={() => fileInputRef.current?.click()}
              >
                Choose another file
              </button>
              <input
                ref={fileInputRef}
                type='file'
                accept='.csv,text/csv'
                className='hidden'
                onChange={handleFileChange}
              />
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
