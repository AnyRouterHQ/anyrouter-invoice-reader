import { appendFile, mkdir, writeFile } from "node:fs/promises"
import { dirname } from "node:path"
import { csvHeader, csvLine } from "./check.mjs"

export async function addRow(file, row) {
  await mkdir(dirname(file), { recursive: true })
  // "wx" creates the header only when the file is new.
  await writeFile(file, csvHeader, { flag: "wx" }).catch((error) => {
    if (error.code !== "EEXIST") throw error
  })
  await appendFile(file, csvLine(row))
}
