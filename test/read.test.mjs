import assert from "node:assert/strict"
import { mkdtemp, readFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test } from "node:test"
import { csvLine, toRow } from "../src/check.mjs"
import { readInvoice } from "../src/read.mjs"
import { addRow } from "../src/store.mjs"

const good = { supplier: "Cty ABC", invoice_number: "0231", date: "2027-01-05", currency: "vnd", subtotal: 1000000, tax: 100000, total: 1100000, lines: [{ amount: 1000000 }] }

test("a correct invoice is marked ok", () => {
  assert.equal(toRow("a.pdf", good).check, "ok")
})

test("a total that does not match the tax is flagged", () => {
  assert.match(toRow("a.pdf", { ...good, total: 1150000 }).check, /tax does not match the total/)
})

test("missing and impossible values are flagged", () => {
  const row = toRow("a.pdf", { ...good, supplier: null, date: "2027-02-30", tax: null })
  assert.match(row.check, /supplier not found/)
  assert.match(row.check, /not a real/)
  assert.match(row.check, /tax not found/)
})

test("CSV cells are quoted and cannot start a formula", () => {
  const line = csvLine(toRow("a.pdf", { ...good, supplier: '=HYPERLINK("x")', tax: -5 }))
  assert.ok(line.includes(`"'=HYPERLINK(""x"")"`))
  assert.ok(line.includes(",-5,"))
})

test("a photo goes to the model as an image and becomes a row in the CSV", async (t) => {
  let sent
  t.mock.method(globalThis, "fetch", async (_, init) => {
    sent = JSON.parse(init.body)
    return Response.json({ choices: [{ message: { content: JSON.stringify(good) } }] })
  })
  const row = await readInvoice("invoice-0231.jpg", Buffer.from("jpg"), { apiKey: "k" })
  assert.equal(sent.messages[0].content[1].type, "image_url")
  const csv = join(await mkdtemp(join(tmpdir(), "inv-")), "invoices.csv")
  await addRow(csv, row)
  await addRow(csv, row)
  assert.equal((await readFile(csv, "utf8")).trim().split("\n").length, 3)
})

test("other file types are refused", async () => {
  await assert.rejects(readInvoice("a.docx", Buffer.from("x"), { apiKey: "k" }), /PDF, PNG/)
})
