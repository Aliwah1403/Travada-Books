// Reading bank and mobile money CSV statements. The app (import preview) and
// the worker (import-csv task) must read every row the same way, so both use
// these functions.

/** Which part of an ambiguous numeric date like 03/04/2026 is the day. */
export type DateOrder = "dmy" | "mdy"

/** The character that separates whole units from cents in amounts. */
export type DecimalSeparator = "." | ","

export interface CsvMapping {
  date?: string
  description?: string
  amount?: string
  debit_column?: string
  credit_column?: string
  type?: string
  counterparty?: string
  category?: string
  reference?: string
  notes?: string
  currency?: string
  amount_sign?: boolean
  /** Set by the user in the import dialog. Absent: worked out from the file. */
  date_order?: DateOrder
}

export interface CsvFormats {
  dateOrder: DateOrder
  /** Undefined when the file doesn't show it; each amount is then read on its own. */
  decimal?: DecimalSeparator
}

export interface CsvImportRow {
  date: string
  name: string
  counterparty_name?: string
  amount: number
  currency: string
  type: "income" | "expense"
  reference_number?: string
  note?: string
}

const MONTH_NAMES: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
}

const NUMERIC_DATE = /^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})$/

function isoDate(year: number, month: number, day: number): string | null {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null
  const d = new Date(Date.UTC(year, month - 1, day))
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) return null
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`
}

function fullYear(y: string): number {
  return y.length === 2 ? 2000 + parseInt(y, 10) : parseInt(y, 10)
}

/**
 * Reads a statement date as YYYY-MM-DD, or null if it can't.
 * `order` decides dates that read both ways, like 03/04/2026; a date whose
 * first or second part is over 12 is read the only way it can be.
 */
export function parseCsvDate(raw: string, order: DateOrder = "dmy"): string | null {
  const s = raw?.trim()
  if (!s) return null

  // YYYY-MM-DD, YYYY/MM/DD, YYYY.MM.DD, optionally followed by a time
  const ymd = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T\s].*)?$/)
  if (ymd) return isoDate(parseInt(ymd[1], 10), parseInt(ymd[2], 10), parseInt(ymd[3], 10))

  // YYYYMMDD
  if (/^\d{8}$/.test(s)) {
    return isoDate(parseInt(s.slice(0, 4), 10), parseInt(s.slice(4, 6), 10), parseInt(s.slice(6, 8), 10))
  }

  // DD/MM/YYYY or MM/DD/YYYY, with / - or . and an optional time after
  const numeric = s.split(/\s+/)[0].match(NUMERIC_DATE)
  if (numeric) {
    const a = parseInt(numeric[1], 10)
    const b = parseInt(numeric[2], 10)
    const year = fullYear(numeric[3])
    if (a > 12 && b <= 12) return isoDate(year, b, a)
    if (b > 12 && a <= 12) return isoDate(year, a, b)
    return order === "mdy" ? isoDate(year, a, b) : isoDate(year, b, a)
  }

  // "1 Oct 2025", "1-Oct-2025", "01-Oct-25"
  const dayMonthYear = s.match(/^(\d{1,2})(?:st|nd|rd|th)?[\s\-/]+([A-Za-z]{3,})[\s\-.,/]*(\d{4}|\d{2})\b/)
  if (dayMonthYear) {
    const month = MONTH_NAMES[dayMonthYear[2].toLowerCase().slice(0, 3)]
    if (month) return isoDate(fullYear(dayMonthYear[3]), month, parseInt(dayMonthYear[1], 10))
  }

  // "Oct 1, 2025", "October 1 2025"
  const monthDayYear = s.match(/^([A-Za-z]{3,})[\s-](\d{1,2})(?:st|nd|rd|th)?[,\s]+(\d{4})\b/)
  if (monthDayYear) {
    const month = MONTH_NAMES[monthDayYear[1].toLowerCase().slice(0, 3)]
    if (month) return isoDate(parseInt(monthDayYear[3], 10), month, parseInt(monthDayYear[2], 10))
  }

  // Last resort for other written-out formats. Read the calendar date in local
  // time: toISOString() would shift it a day in time zones ahead of UTC.
  const d = new Date(s)
  if (!isNaN(d.getTime()) && d.getFullYear() > 1970) {
    return isoDate(d.getFullYear(), d.getMonth() + 1, d.getDate())
  }

  return null
}

/**
 * Looks at every date in a column for one that can only be read one way
 * (13/04/2026 is day first, 04/13/2026 is month first). Null when no date
 * settles it, or when the file has both kinds.
 */
export function detectDateOrder(values: string[]): DateOrder | null {
  let dmy = 0
  let mdy = 0
  for (const v of values) {
    const m = v?.trim().split(/\s+/)[0].match(NUMERIC_DATE)
    if (!m) continue
    const a = parseInt(m[1], 10)
    const b = parseInt(m[2], 10)
    if (a > 12 && b <= 12) dmy++
    else if (b > 12 && a <= 12) mdy++
  }
  if (dmy > 0 && mdy === 0) return "dmy"
  if (mdy > 0 && dmy === 0) return "mdy"
  return null
}

function cleanAmount(raw: string): { s: string; negative: boolean } | null {
  if (!raw) return null
  let s = raw.replace(/[−–—]/g, "-").trim()
  let negative = false
  // Accounting style: (1,250.00)
  if (/^\(.*\)$/.test(s)) {
    negative = true
    s = s.slice(1, -1)
  }
  // Trailing minus: 1,250.00-
  if (/-\s*$/.test(s) && !/^\s*-/.test(s)) {
    negative = true
    s = s.replace(/-\s*$/, "")
  }
  s = s.replace(/[^\d.,\-+]/g, "")
  if (s.startsWith("-")) {
    negative = !negative
    s = s.slice(1)
  } else if (s.startsWith("+")) {
    s = s.slice(1)
  }
  if (!/\d/.test(s)) return null
  return { s, negative }
}

/**
 * Looks at every amount in the amount columns for one that shows which
 * character is the decimal point: 1,250.00 or 12.50 (full stop), 1.250,00 or
 * 12,50 (comma). Null when none shows it, or the file has both.
 */
export function detectDecimalSeparator(values: string[]): DecimalSeparator | null {
  let dot = 0
  let comma = 0
  for (const v of values) {
    const c = cleanAmount(v ?? "")
    if (!c) continue
    const lastDot = c.s.lastIndexOf(".")
    const lastComma = c.s.lastIndexOf(",")
    if (lastDot >= 0 && lastComma >= 0) {
      if (lastDot > lastComma) dot++
      else comma++
    } else if (lastComma >= 0 && /^\d*,\d{1,2}$/.test(c.s)) {
      comma++
    } else if (lastDot >= 0 && /^\d*\.\d{1,2}$/.test(c.s)) {
      dot++
    }
  }
  if (dot > 0 && comma === 0) return "."
  if (comma > 0 && dot === 0) return ","
  return null
}

/**
 * Reads a statement amount, keeping its sign. With `decimal` known for the
 * file, the other separator is a thousands separator. Without it, each
 * amount is read on its own: the last of two different separators is the
 * decimal point, a separator that repeats is a thousands separator, and a
 * single comma followed by exactly three digits (1,250) is a thousands
 * separator.
 */
export function parseCsvAmount(raw: string, decimal?: DecimalSeparator): number | null {
  const c = cleanAmount(raw)
  if (!c) return null
  let { s } = c

  const sep: DecimalSeparator | null = (() => {
    if (decimal) return decimal
    const commas = (s.match(/,/g) ?? []).length
    const dots = (s.match(/\./g) ?? []).length
    if (commas && dots) return s.lastIndexOf(",") > s.lastIndexOf(".") ? "," : "."
    if (commas) return commas === 1 && !/,\d{3}$/.test(s) ? "," : null
    if (dots) return dots === 1 ? "." : null
    return null
  })()

  if (sep === ",") s = s.replace(/\./g, "").replace(",", ".").replace(/,/g, "")
  else if (sep === ".") s = s.replace(/,/g, "")
  else s = s.replace(/[.,]/g, "")

  // A decimal separator that appears twice (e.g. "1.2.3" read with ".") is not a number.
  if ((s.match(/\./g) ?? []).length > 1) return null
  const n = parseFloat(s)
  if (isNaN(n)) return null
  return c.negative ? -n : n
}

/** Works out the date order and decimal separator for a whole file. */
export function detectCsvFormats(
  rows: Record<string, string>[],
  mapping: CsvMapping,
): { dateOrder: DateOrder | null; decimal: DecimalSeparator | null } {
  const dates = mapping.date ? rows.map((r) => r[mapping.date!] ?? "") : []
  const amountColumns = [mapping.amount, mapping.debit_column, mapping.credit_column].filter(
    (c): c is string => !!c,
  )
  const amounts = rows.flatMap((r) => amountColumns.map((c) => r[c] ?? ""))
  return { dateOrder: detectDateOrder(dates), decimal: detectDecimalSeparator(amounts) }
}

/** The formats to import a file with: the user's date order wins over the detected one. */
export function resolveCsvFormats(rows: Record<string, string>[], mapping: CsvMapping): CsvFormats {
  const detected = detectCsvFormats(rows, mapping)
  return {
    dateOrder: mapping.date_order ?? detected.dateOrder ?? "dmy",
    decimal: detected.decimal ?? undefined,
  }
}

/** Turns one CSV row into a transaction, or null when it has no usable date or amount. */
export function mapCsvRow(
  raw: Record<string, string>,
  mapping: CsvMapping,
  defaultCurrency: string,
  formats: CsvFormats,
): CsvImportRow | null {
  const date = parseCsvDate(mapping.date ? (raw[mapping.date] ?? "") : "", formats.dateOrder)
  if (!date) return null

  let amount = 0
  let type: "income" | "expense" = "expense"

  if (mapping.debit_column && mapping.credit_column) {
    const debit = Math.abs(parseCsvAmount(raw[mapping.debit_column] ?? "", formats.decimal) ?? 0)
    const credit = Math.abs(parseCsvAmount(raw[mapping.credit_column] ?? "", formats.decimal) ?? 0)
    if (debit > 0) {
      amount = debit
      type = "expense"
    } else if (credit > 0) {
      amount = credit
      type = "income"
    } else return null
  } else if (mapping.amount) {
    const rawAmt = parseCsvAmount(raw[mapping.amount] ?? "", formats.decimal)
    if (rawAmt === null || rawAmt === 0) return null
    amount = Math.abs(rawAmt)
    if (mapping.type) {
      const tv = (raw[mapping.type] ?? "").toLowerCase()
      type = tv.includes("credit") || tv.includes("income") || tv.includes("receipt") ? "income" : "expense"
    } else if (mapping.amount_sign) {
      type = rawAmt > 0 ? "income" : "expense"
    } else {
      type = rawAmt > 0 ? "expense" : "income"
    }
  } else return null

  const currency = (() => {
    if (!mapping.currency) return defaultCurrency
    // A known column header is looked up; anything else is an ISO code.
    const isColumn = Object.keys(raw).includes(mapping.currency)
    return (isColumn ? raw[mapping.currency]?.trim().toUpperCase() : mapping.currency.toUpperCase()) || defaultCurrency
  })()

  return {
    date,
    name: (mapping.description ? raw[mapping.description] : undefined)?.trim() || "Imported transaction",
    counterparty_name: mapping.counterparty ? raw[mapping.counterparty]?.trim() || undefined : undefined,
    amount,
    currency,
    type,
    reference_number: mapping.reference ? raw[mapping.reference]?.trim() || undefined : undefined,
    note: mapping.notes ? raw[mapping.notes]?.trim() || undefined : undefined,
  }
}
