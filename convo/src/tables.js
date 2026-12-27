import Papa from 'papaparse'
import { category } from './formats.js'

const mime = {
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  xls: 'application/vnd.ms-excel',
  xlsb: 'application/vnd.ms-excel.sheet.binary.macroEnabled.12',
  ods: 'application/vnd.oasis.opendocument.spreadsheet',
  csv: 'text/csv',
  tsv: 'text/tab-separated-values',
  json: 'application/json',
  jsonl: 'application/x-ndjson',
  yaml: 'application/yaml',
}
const delim = { csv: ',', tsv: '\t' }
const maxCells = 500000

function checkSize(rows, cols) {
  if (!rows || !cols) throw new Error('No rows to export.')
  if (rows * cols > maxCells)
    throw new Error('Please split this table into sections of at most 500,000 cells.')
}
async function parseData(text, from) {
  try {
    if (from === 'json') return JSON.parse(text)
    if (from === 'jsonl')
      return text
        .split(/\r?\n/)
        .filter((l) => l.trim())
        .map((l) => JSON.parse(l))
    return (await import('yaml')).parse(text, { maxAliasCount: 20, schema: 'core', strict: true })
  } catch {
    throw new Error('Invalid ' + from.toUpperCase() + ' data. Check the syntax and UTF-8 encoding.')
  }
}
async function writeData(value, to) {
  let encoded
  if (to === 'yaml') encoded = (await import('yaml')).stringify(value, { aliasDuplicateObjects: false })
  else if (to === 'jsonl')
    encoded = (Array.isArray(value) ? value : [value]).map((item) => JSON.stringify(item)).join('\n') + '\n'
  else encoded = JSON.stringify(value, null, 2) + '\n'
  return new Blob([encoded], { type: mime[to] })
}

function rowsFromData(input) {
  const rows = Array.isArray(input) ? input : [input]
  if (!rows.length) throw new Error('This data set is empty.')
  const cell = (v) => (v !== null && typeof v === 'object' ? JSON.stringify(v) : (v ?? ''))
  if (rows.every(Array.isArray)) return rows.map((row) => row.map(cell))
  if (!rows.every((r) => r && typeof r === 'object' && !Array.isArray(r)))
    throw new Error('For table export, use an array of records or an array of rows.')
  const keys = [...new Set(rows.flatMap((r) => Object.keys(r)))]
  checkSize(rows.length + 1, keys.length)
  return [keys, ...rows.map((row) => keys.map((k) => (Object.hasOwn(row, k) ? cell(row[k]) : '')))]
}

function records(rows, width) {
  const names = Array.from({ length: width }, (_, i) => String(rows[0][i] ?? '').trim())
  if (rows.length < 2 || names.includes('') || new Set(names).size !== names.length) return rows
  return rows.slice(1).map((row) => Object.fromEntries(names.map((name, i) => [name, row[i] ?? ''])))
}

async function readTable(file, from) {
  if (delim[from]) {
    const input = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer())
    const result = Papa.parse(input, { delimiter: delim[from], skipEmptyLines: false })
    if (result.errors.some((err) => err.type === 'Quotes'))
      throw new Error('Check the quotes in the source table.')
    if (/(\r|\n)$/.test(input)) result.data.pop()
    return result.data
  }
  const { read, utils } = await import('@e965/xlsx')
  const data = new Uint8Array(await file.arrayBuffer())
  if (!((data[0] === 80 && data[1] === 75) || (data[0] === 208 && data[1] === 207)))
    throw new Error('Check the workbook format. Expected an Excel or OpenDocument file.')
  const book = read(data, {
    sheets: 0,
    dense: true,
    cellHTML: false,
    cellFormula: false,
    cellText: true,
    sheetRows: maxCells + 1,
  })
  const sheet = book.Sheets[book.SheetNames[0]]
  if (!sheet?.['!ref']) throw new Error('The first sheet has no data.')
  const { s, e } = utils.decode_range(sheet['!fullref'] || sheet['!ref'])
  checkSize(e.r - s.r + 1, e.c - s.c + 1)
  return utils.sheet_to_json(sheet, { header: 1, raw: false, defval: '' })
}

export async function convertFile(file, from, to) {
  if (file.size > 20 * 1024 * 1024) throw new Error('Use a table or data file under 20 MB.')
  let rows
  if (category(from) === 'Data') {
    const input = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer())
    if (!input.trim()) throw new Error('This data file is empty.')
    const value = await parseData(input, from)
    if (category(to) === 'Data') return writeData(value, to)
    rows = rowsFromData(value)
  } else rows = await readTable(file, from)
  const width = rows.reduce((n, row) => Math.max(n, row.length), 0)
  checkSize(rows.length, width)
  if (category(to) === 'Data') return writeData(records(rows, width), to)
  if (delim[to]) {
    const csv = Papa.unparse(rows, { delimiter: delim[to], escapeFormulae: /^\s*[=+@-]|^[\t\r]/ })
    return new Blob([csv], { type: mime[to] })
  }
  if (to === 'xls' && (rows.length > 65536 || width > 256))
    throw new Error('This sheet exceeds XLS limits. Choose XLSX.')
  if (width > 16384) throw new Error('Too many columns. Choose CSV or TSV.')
  const { utils, write } = await import('@e965/xlsx')
  const book = utils.book_new()
  utils.book_append_sheet(book, utils.aoa_to_sheet(rows), 'Sheet1')
  return new Blob([write(book, { type: 'array', bookType: to, compression: true })], { type: mime[to] })
}
