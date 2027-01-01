import { readFile, readdir, stat } from "node:fs/promises"
import { createServer } from "node:http"
import { basename, extname, join } from "node:path"
import { pathToFileURL } from "node:url"
import { rateLimiter, readBody, send } from "./http.mjs"
import { readInvoice, TYPES } from "./read.mjs"
import { addRow } from "./store.mjs"

const PUBLIC = new URL("../public/", import.meta.url)

export function createApp({ csv = process.env.CSV_FILE || "data/invoices.csv", options } = {}) {
  const allow = rateLimiter(30)
  return createServer(async (request, response) => {
    try {
      const url = new URL(request.url, "http://localhost")
      if (request.method === "GET" && url.pathname === "/") return send(response, 200, await readFile(new URL("index.html", PUBLIC)), "text/html; charset=utf-8")
      if (request.method === "GET" && url.pathname === "/page.css") return send(response, 200, await readFile(new URL("page.css", PUBLIC)), "text/css")
      if (request.method === "GET" && url.pathname === "/invoices.csv") {
        const data = await readFile(csv).catch(() => null)
        if (!data) return send(response, 404, { error: "no rows yet" })
        return send(response, 200, data, "text/csv; charset=utf-8", { "content-disposition": 'attachment; filename="invoices.csv"' })
      }
      if (request.method === "POST" && url.pathname === "/read") {
        // A binary content type forces a CORS preflight, so other websites cannot spend your key.
        if (request.headers["content-type"] !== "application/octet-stream") return send(response, 415, { error: "send the file as application/octet-stream" })
        if (!allow(request.socket.remoteAddress)) return send(response, 429, { error: "too many files, try again in a minute" })
        const name = basename(url.searchParams.get("name") ?? "")
        const row = await readInvoice(name, await readBody(request, 10 * 1024 * 1024), options)
        await addRow(csv, row)
        return send(response, 200, row)
      }
      send(response, 404, { error: "not found" })
    } catch (error) {
      console.error(error.message)
      send(response, error.status ?? 500, { error: error.message })
    }
  })
}

async function fromCommandLine(paths) {
  const csv = process.env.CSV_FILE || "data/invoices.csv"
  for (const path of paths) {
    const files = (await stat(path)).isDirectory() ? (await readdir(path)).filter((f) => TYPES[extname(f).toLowerCase()]).map((f) => join(path, f)) : [path]
    for (const file of files) {
      try {
        const row = await readInvoice(basename(file), await readFile(file))
        await addRow(csv, row)
        console.log(`${row.file}: ${row.supplier || "?"}, ${row.date || "?"}, tax ${row.tax ?? "?"}, total ${row.total ?? "?"} ${row.currency}. 1 row added. ${row.check === "ok" ? "" : `Please check: ${row.check}.`}`)
      } catch (error) {
        console.error(`${file}: ${error.message}`)
        process.exitCode = 1
      }
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const paths = process.argv.slice(2)
  if (paths.length) await fromCommandLine(paths)
  else {
    const port = Number(process.env.PORT || 3000)
    createApp().listen(port, process.env.HOST || "127.0.0.1", () => console.log(`http://localhost:${port}`))
  }
}
