import { describe, expect, it } from "vitest"
import {
  detectDateOrder,
  detectDecimalSeparator,
  mapCsvRow,
  parseCsvAmount,
  parseCsvDate,
  resolveCsvFormats,
} from "../src/csv-import"

describe("parseCsvDate", () => {
  it("reads ISO and compact dates, with or without a time", () => {
    expect(parseCsvDate("2026-04-03")).toBe("2026-04-03")
    expect(parseCsvDate("2026/04/03")).toBe("2026-04-03")
    expect(parseCsvDate("2026-04-03 14:22:10")).toBe("2026-04-03")
    expect(parseCsvDate("2026-04-03T14:22:10Z")).toBe("2026-04-03")
    expect(parseCsvDate("20260403")).toBe("2026-04-03")
  })

  it("reads ambiguous numeric dates in the order it is given", () => {
    expect(parseCsvDate("03/04/2026")).toBe("2026-04-03")
    expect(parseCsvDate("03/04/2026", "dmy")).toBe("2026-04-03")
    expect(parseCsvDate("03/04/2026", "mdy")).toBe("2026-03-04")
    expect(parseCsvDate("03.04.26", "dmy")).toBe("2026-04-03")
  })

  it("reads a date that only works one way regardless of the order", () => {
    expect(parseCsvDate("13/04/2026", "mdy")).toBe("2026-04-13")
    expect(parseCsvDate("04/13/2026", "dmy")).toBe("2026-04-13")
  })

  it("reads written-out months", () => {
    expect(parseCsvDate("1 Oct 2025")).toBe("2025-10-01")
    expect(parseCsvDate("01-Oct-25")).toBe("2025-10-01")
    expect(parseCsvDate("1st October 2025")).toBe("2025-10-01")
    expect(parseCsvDate("Oct 1, 2025")).toBe("2025-10-01")
    expect(parseCsvDate("October 1st 2025")).toBe("2025-10-01")
  })

  it("rejects dates that don't exist", () => {
    expect(parseCsvDate("2026-13-01")).toBeNull()
    expect(parseCsvDate("31/02/2026")).toBeNull()
    expect(parseCsvDate("")).toBeNull()
    expect(parseCsvDate("not a date")).toBeNull()
  })
})

describe("detectDateOrder", () => {
  it("finds the order from a date that only reads one way", () => {
    expect(detectDateOrder(["03/04/2026", "13/04/2026"])).toBe("dmy")
    expect(detectDateOrder(["03/04/2026", "04/13/2026"])).toBe("mdy")
  })

  it("returns null when nothing settles it, or the file has both", () => {
    expect(detectDateOrder(["03/04/2026", "05/06/2026"])).toBeNull()
    expect(detectDateOrder(["13/04/2026", "04/13/2026"])).toBeNull()
    expect(detectDateOrder(["2026-04-13"])).toBeNull()
  })
})

describe("parseCsvAmount", () => {
  it("reads full-stop decimals with comma thousands", () => {
    expect(parseCsvAmount("1,250.50")).toBe(1250.5)
    expect(parseCsvAmount("KES 12,345,678.00")).toBe(12345678)
    expect(parseCsvAmount("12.5")).toBe(12.5)
  })

  it("reads comma decimals with full-stop or space thousands", () => {
    expect(parseCsvAmount("1.250,50")).toBe(1250.5)
    expect(parseCsvAmount("1 250,50")).toBe(1250.5)
    expect(parseCsvAmount("12,5")).toBe(12.5)
    expect(parseCsvAmount("12,50")).toBe(12.5)
  })

  it("reads a lone comma before three digits as a thousands separator", () => {
    expect(parseCsvAmount("1,250")).toBe(1250)
    expect(parseCsvAmount("1,250,000")).toBe(1250000)
    expect(parseCsvAmount("1.250.000")).toBe(1250000)
  })

  it("uses the file's decimal separator when it is known", () => {
    expect(parseCsvAmount("1.250", ",")).toBe(1250)
    expect(parseCsvAmount("1,250", ".")).toBe(1250)
    expect(parseCsvAmount("1,25", ",")).toBe(1.25)
  })

  it("keeps the sign, including accounting and trailing-minus styles", () => {
    expect(parseCsvAmount("-1,250.00")).toBe(-1250)
    expect(parseCsvAmount("−50")).toBe(-50)
    expect(parseCsvAmount("(1,250.00)")).toBe(-1250)
    expect(parseCsvAmount("1,250.00-")).toBe(-1250)
    expect(parseCsvAmount("+20")).toBe(20)
  })

  it("returns null for blanks and non-numbers", () => {
    expect(parseCsvAmount("")).toBeNull()
    expect(parseCsvAmount("-")).toBeNull()
    expect(parseCsvAmount("n/a")).toBeNull()
  })
})

describe("detectDecimalSeparator", () => {
  it("finds the separator from amounts that show it", () => {
    expect(detectDecimalSeparator(["1,250", "12.50"])).toBe(".")
    expect(detectDecimalSeparator(["1.250", "12,50"])).toBe(",")
    expect(detectDecimalSeparator(["1.250,00"])).toBe(",")
  })

  it("returns null when no amount shows it", () => {
    expect(detectDecimalSeparator(["1,250", "300"])).toBeNull()
    expect(detectDecimalSeparator([""])).toBeNull()
  })
})

describe("resolveCsvFormats and mapCsvRow", () => {
  const rows = [
    { Date: "04/13/2026", Details: "Rent", Amount: "-1,250" },
    { Date: "04/03/2026", Details: "Client payment", Amount: "300.00" },
  ]

  it("works the formats out from the file", () => {
    expect(resolveCsvFormats(rows, { date: "Date", amount: "Amount" })).toEqual({
      dateOrder: "mdy",
      decimal: ".",
    })
  })

  it("lets the user's date order win over the detected one", () => {
    expect(resolveCsvFormats(rows, { date: "Date", amount: "Amount", date_order: "dmy" }).dateOrder).toBe("dmy")
  })

  it("defaults to day first when nothing settles it", () => {
    expect(resolveCsvFormats([{ Date: "03/04/2026", Amount: "5" }], { date: "Date", amount: "Amount" }).dateOrder).toBe(
      "dmy",
    )
  })

  it("maps a signed-amount row", () => {
    const mapping = { date: "Date", description: "Details", amount: "Amount", amount_sign: true }
    const formats = resolveCsvFormats(rows, mapping)
    expect(mapCsvRow(rows[0], mapping, "USD", formats)).toEqual({
      date: "2026-04-13",
      name: "Rent",
      counterparty_name: undefined,
      amount: 1250,
      currency: "USD",
      type: "expense",
      reference_number: undefined,
      note: undefined,
    })
    expect(mapCsvRow(rows[1], mapping, "USD", formats)).toMatchObject({
      date: "2026-04-03",
      amount: 300,
      type: "income",
    })
  })

  it("maps debit and credit columns, whatever sign the bank uses", () => {
    const mapping = { date: "Date", debit_column: "Out", credit_column: "In" }
    const formats = { dateOrder: "dmy" as const }
    expect(mapCsvRow({ Date: "2026-04-03", Out: "-45.00", In: "" }, mapping, "KES", formats)).toMatchObject({
      amount: 45,
      type: "expense",
    })
    expect(mapCsvRow({ Date: "2026-04-03", Out: "", In: "2,000.00" }, mapping, "KES", formats)).toMatchObject({
      amount: 2000,
      type: "income",
    })
    expect(mapCsvRow({ Date: "2026-04-03", Out: "", In: "" }, mapping, "KES", formats)).toBeNull()
  })

  it("skips rows without a usable date", () => {
    expect(mapCsvRow({ Date: "", Amount: "5" }, { date: "Date", amount: "Amount" }, "KES", { dateOrder: "dmy" })).toBeNull()
  })
})
