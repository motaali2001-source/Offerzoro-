// Reads a spreadsheet the admin picked (CSV, TSV or Excel .xlsx) into plain
// rows of text, in the browser or on the server. No library: an .xlsx file
// is a zip of XML files, unzipped with the built-in DecompressionStream.
// Old binary .xls files aren't readable this way; the admin is asked to save
// them as .xlsx or CSV.

export interface SheetTable {
  /** The header row's names (blank ones become "Column N"). */
  headers: string[]
  /** Data rows under the header, each as long as `headers`. */
  rows: string[][]
  /** 1-based line of each data row in the file (for the results). */
  lines: number[]
  kind: "csv" | "xlsx"
}

export class SheetError extends Error {}

const MAX_FILE_BYTES = 15 * 1024 * 1024

/** Read a picked file into a table. Throws SheetError with a plain reason. */
export async function readSheetFile(file: Blob & { name?: string }): Promise<SheetTable> {
  if (file.size === 0) throw new SheetError("This file is empty.")
  if (file.size > MAX_FILE_BYTES) throw new SheetError("This file is over 15 MB. Split it into smaller files.")
  const bytes = new Uint8Array(await file.arrayBuffer())
  const name = (file.name || "").toLowerCase()
  if (bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0) {
    throw new SheetError("Old .xls files can't be read. In Excel choose File → Save As → Excel Workbook (.xlsx) or CSV, then upload that.")
  }
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
    return toTable(await parseXlsx(bytes), "xlsx")
  }
  if (/\.(xlsx|xlsm)$/.test(name)) throw new SheetError("This Excel file looks damaged. Open it in Excel and save it again.")
  return toTable(parseCsv(decodeText(bytes)), "csv")
}

// ---------------------------------------------------------------- text --

function decodeText(bytes: Uint8Array): string {
  // UTF-16 exports (some Excel "Unicode text" files).
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes.subarray(2))
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes.subarray(2))
  const utf8 = new TextDecoder("utf-8").decode(bytes)
  // Many replacement characters: probably a Windows (ANSI) file.
  const bad = (utf8.match(/�/g) || []).length
  if (bad > 3) {
    try {
      return new TextDecoder("windows-1252").decode(bytes)
    } catch {
      /* keep UTF-8 */
    }
  }
  return utf8.replace(/^﻿/, "")
}

/** CSV / TSV / semicolon-separated text, with quoted fields. */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, "")
  const delimiter = detectDelimiter(src)
  const rows: string[][] = []
  let row: string[] = []
  let field = ""
  let quoted = false
  let i = 0
  while (i < src.length) {
    const ch = src[i]
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"'
          i += 2
          continue
        }
        quoted = false
        i++
        continue
      }
      field += ch
      i++
      continue
    }
    if (ch === '"' && field.trim() === "") {
      quoted = true
      field = ""
      i++
      continue
    }
    if (ch === delimiter) {
      row.push(field)
      field = ""
      i++
      continue
    }
    if (ch === "\r" || ch === "\n") {
      row.push(field)
      rows.push(row)
      row = []
      field = ""
      if (ch === "\r" && src[i + 1] === "\n") i++
      i++
      continue
    }
    field += ch
    i++
  }
  if (field !== "" || row.length) {
    row.push(field)
    rows.push(row)
  }
  return rows
}

function detectDelimiter(src: string): string {
  const sample = src.split(/\r?\n/).filter((l) => l.trim()).slice(0, 10)
  let best = ","
  let bestScore = 0
  for (const d of [",", ";", "\t", "|"]) {
    const counts = sample.map((l) => countOutsideQuotes(l, d))
    const score = counts.length ? Math.min(...counts) * 2 + counts.reduce((a, b) => a + b, 0) / counts.length : 0
    if (score > bestScore) {
      best = d
      bestScore = score
    }
  }
  return best
}

function countOutsideQuotes(line: string, d: string): number {
  let n = 0
  let q = false
  for (const ch of line) {
    if (ch === '"') q = !q
    else if (ch === d && !q) n++
  }
  return n
}

// ---------------------------------------------------------------- xlsx --

async function parseXlsx(bytes: Uint8Array): Promise<string[][]> {
  const zip = readZip(bytes)
  const text = async (path: string): Promise<string | null> => {
    const entry = zip.get(path) ?? zip.get(path.replace(/^\//, ""))
    return entry ? new TextDecoder("utf-8").decode(await inflate(bytes, entry)) : null
  }

  const workbook = await text("xl/workbook.xml")
  if (!workbook) throw new SheetError("This isn't an Excel workbook. Upload an .xlsx or CSV file.")
  const rels = (await text("xl/_rels/workbook.xml.rels")) ?? ""

  // The first sheet that isn't hidden.
  const sheets = [...workbook.matchAll(/<(?:\w+:)?sheet\b([^>]*)\/?>/g)].map((m) => attrs(m[1]))
  const first = sheets.find((s) => !/hidden/i.test(s.state ?? "")) ?? sheets[0]
  let path = "xl/worksheets/sheet1.xml"
  const rid = first ? first["r:id"] ?? Object.entries(first).find(([k]) => /:id$/.test(k))?.[1] : null
  if (rid) {
    const rel = [...rels.matchAll(/<(?:\w+:)?Relationship\b([^>]*)\/?>/g)].map((m) => attrs(m[1])).find((r) => r.Id === rid)
    if (rel?.Target) path = rel.Target.startsWith("/") ? rel.Target.slice(1) : `xl/${rel.Target.replace(/^\.\//, "")}`
  }
  const sheet = await text(path)
  if (!sheet) throw new SheetError("Couldn't find a sheet in this workbook.")

  const shared: string[] = []
  const sst = await text("xl/sharedStrings.xml")
  if (sst) {
    for (const m of sst.matchAll(/<(?:\w+:)?si\b[^>]*>([\s\S]*?)<\/(?:\w+:)?si>/g)) shared.push(richText(m[1]))
  }

  const rows: string[][] = []
  for (const rm of sheet.matchAll(/<(?:\w+:)?row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?row>)/g)) {
    const rowAttrs = attrs(rm[1])
    const rowIndex = rowAttrs.r ? Number(rowAttrs.r) - 1 : rows.length
    const cells: string[] = []
    let next = 0
    for (const cm of (rm[2] ?? "").matchAll(/<(?:\w+:)?c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g)) {
      const a = attrs(cm[1])
      const col = a.r ? columnIndex(a.r) : next
      next = col + 1
      cells[col] = cellValue(a.t, cm[2] ?? "", shared)
    }
    for (let i = 0; i < cells.length; i++) if (cells[i] === undefined) cells[i] = ""
    if (rowIndex >= 0 && rowIndex < 1_000_000) rows[rowIndex] = cells
  }
  for (let i = 0; i < rows.length; i++) if (!rows[i]) rows[i] = []
  return rows
}

function cellValue(type: string | undefined, inner: string, shared: string[]): string {
  const v = /<(?:\w+:)?v\b[^>]*>([\s\S]*?)<\/(?:\w+:)?v>/.exec(inner)?.[1]
  switch (type) {
    case "s":
      return v !== undefined ? shared[Number(v)] ?? "" : ""
    case "inlineStr": {
      const is = /<(?:\w+:)?is\b[^>]*>([\s\S]*?)<\/(?:\w+:)?is>/.exec(inner)?.[1]
      return is ? richText(is) : ""
    }
    case "b":
      return v === "1" ? "TRUE" : v === "0" ? "FALSE" : ""
    case "str":
    case "e":
      return v !== undefined ? decodeXml(v) : ""
    default: {
      if (v === undefined) return ""
      const raw = decodeXml(v).trim()
      // Tidy floating-point noise (0.44999999999999996 -> 0.45).
      if (/^-?\d+(\.\d+)?(e[-+]?\d+)?$/i.test(raw)) {
        const n = Number(raw)
        if (Number.isFinite(n)) return String(Number(n.toPrecision(12)))
      }
      return raw
    }
  }
}

/** All the <t> runs of a string item, without phonetic hints. */
function richText(xml: string): string {
  const body = xml.replace(/<(?:\w+:)?rPh\b[\s\S]*?<\/(?:\w+:)?rPh>/g, "")
  let out = ""
  for (const m of body.matchAll(/<(?:\w+:)?t\b[^>]*>([\s\S]*?)<\/(?:\w+:)?t>/g)) out += m[1]
  return decodeXml(out)
}

function attrs(s: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const m of s.matchAll(/([\w:.-]+)\s*=\s*("([^"]*)"|'([^']*)')/g)) out[m[1]] = decodeXml(m[3] ?? m[4] ?? "")
  return out
}

function columnIndex(ref: string): number {
  const letters = /^[A-Z]+/i.exec(ref)?.[0]?.toUpperCase() ?? "A"
  let n = 0
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64)
  return n - 1
}

function decodeXml(s: string): string {
  return s
    .replace(/_x([0-9A-Fa-f]{4})_/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&")
}

// ---------------------------------------------------------------- zip --

interface ZipEntry {
  method: number
  compressedSize: number
  localOffset: number
}

function readZip(bytes: Uint8Array): Map<string, ZipEntry> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let eocd = -1
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 22 - 65535); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocd = i
      break
    }
  }
  if (eocd < 0) throw new SheetError("This Excel file looks damaged. Open it in Excel and save it again.")
  const count = view.getUint16(eocd + 10, true)
  let p = view.getUint32(eocd + 16, true)
  const entries = new Map<string, ZipEntry>()
  const names = new TextDecoder("utf-8")
  for (let n = 0; n < count && p + 46 <= bytes.length; n++) {
    if (view.getUint32(p, true) !== 0x02014b50) break
    const method = view.getUint16(p + 10, true)
    const compressedSize = view.getUint32(p + 20, true)
    const nameLen = view.getUint16(p + 28, true)
    const extraLen = view.getUint16(p + 30, true)
    const commentLen = view.getUint16(p + 32, true)
    const localOffset = view.getUint32(p + 42, true)
    if (compressedSize === 0xffffffff || localOffset === 0xffffffff) throw new SheetError("This file is too large. Split it into smaller files.")
    const name = names.decode(bytes.subarray(p + 46, p + 46 + nameLen)).replace(/\\/g, "/")
    entries.set(name, { method, compressedSize, localOffset })
    p += 46 + nameLen + extraLen + commentLen
  }
  return entries
}

async function inflate(bytes: Uint8Array, e: ZipEntry): Promise<Uint8Array> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (view.getUint32(e.localOffset, true) !== 0x04034b50) throw new SheetError("This Excel file looks damaged. Open it in Excel and save it again.")
  const start = e.localOffset + 30 + view.getUint16(e.localOffset + 26, true) + view.getUint16(e.localOffset + 28, true)
  const data = bytes.slice(start, start + e.compressedSize)
  if (e.method === 0) return data
  if (e.method !== 8) throw new SheetError("This Excel file uses a format that can't be read. Save it again as .xlsx or CSV.")
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

// ---------------------------------------------------------------- table --

/**
 * Find the header row (reports often start with a title or date range) and
 * the data under it. Blank rows are dropped; every row is padded to the
 * header's width.
 */
function toTable(raw: string[][], kind: "csv" | "xlsx"): SheetTable {
  const rows = raw.map((r) => (r ?? []).map((c) => String(c ?? "").replace(/ /g, " ").trim()))
  const filled = (r: string[]) => r.filter((c) => c !== "").length
  const firstRows = rows.slice(0, 20)
  const widest = Math.max(0, ...firstRows.map(filled))
  if (widest === 0) throw new SheetError("This file has no data.")
  const headerAt = firstRows.findIndex((r) => filled(r) >= Math.max(2, Math.ceil(widest * 0.6)))
  const h = headerAt >= 0 ? headerAt : firstRows.findIndex((r) => filled(r) > 0)

  const width = Math.max(rows[h].length, ...rows.slice(h + 1, h + 200).map((r) => r.length))
  const seen = new Map<string, number>()
  const headers = Array.from({ length: width }, (_, i) => {
    const base = rows[h][i] || `Column ${i + 1}`
    const n = (seen.get(base.toLowerCase()) ?? 0) + 1
    seen.set(base.toLowerCase(), n)
    return n > 1 ? `${base} (${n})` : base
  })

  const data: string[][] = []
  const lines: number[] = []
  for (let i = h + 1; i < rows.length; i++) {
    const r = rows[i]
    if (!r || filled(r) === 0) continue
    data.push(Array.from({ length: width }, (_, c) => r[c] ?? ""))
    lines.push(i + 1)
  }
  if (!data.length) throw new SheetError("Found the column names but no rows under them.")
  return { headers, rows: data, lines, kind }
}
