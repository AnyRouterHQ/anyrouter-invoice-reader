// Turn the model's answer into one clean row, and say what does not add up.
export const COLUMNS = ["file", "supplier", "invoice_number", "date", "currency", "subtotal", "tax", "total", "check"]

const text = (value) => String(value ?? "").trim()
const amount = (value) => (typeof value === "number" && Number.isFinite(value) ? value : null)
const realDate = (value) => new Date(`${value}T00:00:00Z`).toISOString().startsWith(value)

export function toRow(file, data) {
  const row = {
    file,
    supplier: text(data.supplier),
    invoice_number: text(data.invoice_number),
    date: text(data.date),
    currency: text(data.currency).toUpperCase(),
    subtotal: amount(data.subtotal),
    tax: amount(data.tax),
    total: amount(data.total),
  }
  const problems = []
  for (const field of ["supplier", "date"]) if (!row[field]) problems.push(`${field} not found`)
  if (row.date && !(/^\d{4}-\d{2}-\d{2}$/.test(row.date) && !Number.isNaN(Date.parse(row.date)) && realDate(row.date))) problems.push("date is not a real YYYY-MM-DD date")
  if (row.total === null) problems.push("total not found")
  // VND and JPY have no cents, so allow one unit of rounding.
  const slack = ["VND", "JPY"].includes(row.currency) ? 1 : 0.01
  const off = (a, b) => Math.abs(a - b) > slack + 1e-9
  if (row.tax === null) problems.push("tax not found")
  if (row.subtotal !== null && row.tax !== null && row.total !== null && off(row.subtotal + row.tax, row.total)) {
    problems.push("the tax does not match the total")
  }
  const lines = (Array.isArray(data.lines) ? data.lines : []).map((line) => amount(line?.amount))
  if (row.subtotal !== null && row.tax !== null && lines.length && lines.every((n) => n !== null)) {
    const sum = lines.reduce((a, b) => a + b, 0)
    // Some invoices print line amounts with tax included.
    if (off(sum, row.subtotal) && off(sum, row.total)) problems.push("the lines do not add up")
  }
  row.check = problems.join("; ") || "ok"
  return row
}

function cell(value) {
  let out = value === null ? "" : String(value)
  // Stop a spreadsheet from running text that starts like a formula.
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(out)) out = `'${out}`
  return /[",\r\n]/.test(out) ? `"${out.replaceAll('"', '""')}"` : out
}

export const csvHeader = `${COLUMNS.join(",")}\n`
export const csvLine = (row) => `${COLUMNS.map((name) => cell(row[name])).join(",")}\n`
