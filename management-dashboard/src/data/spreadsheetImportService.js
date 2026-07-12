import * as XLSX from 'xlsx'

// Excel/ODS date cells are stored as plain serial numbers with a date-shaped display
// format, not text -- read naively, a date of birth column comes through as a raw number
// like 45444. cellDates:true (converting to a JS Date first) was tried and produces an
// off-by-one-day result here due to how SheetJS's Date construction interacts with
// XLSX's 1900 leap-year-bug epoch -- verified by direct testing. Going straight through
// XLSX.SSF.parse_date_code() on the raw serial gives the exact calendar date with no
// Date/timezone object involved at all, so that's what's used instead.
function isDateFormattedCell(cell) {
  return Boolean(cell) && cell.t === 'n' && Boolean(cell.z) && XLSX.SSF.is_date(cell.z)
}

function cellValue(cell) {
  if (!cell) return ''
  if (isDateFormattedCell(cell)) {
    const parsed = XLSX.SSF.parse_date_code(cell.v)
    if (parsed) return `${parsed.y}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`
  }
  return cell.v !== undefined ? cell.v : ''
}

// Reads a worksheet into an array of row arrays (including the header row at index 0),
// resolving date-formatted cells via cellValue() above instead of XLSX.utils.sheet_to_json,
// which doesn't expose enough cell metadata to detect dates reliably.
export function sheetToRows(sheet) {
  const range = XLSX.utils.decode_range(sheet['!ref'] || 'A1:A1')
  const rows = []
  for (let r = range.s.r; r <= range.e.r; r += 1) {
    const row = []
    for (let c = range.s.c; c <= range.e.c; c += 1) {
      row.push(cellValue(sheet[XLSX.utils.encode_cell({ r, c })]))
    }
    rows.push(row)
  }
  return rows
}

export function normalizeSpreadsheetHeader(header = '') {
  return String(header)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
}

export function parseCsvText(text = '', delimiter = ',') {
  const rows = []
  let currentRow = []
  let currentCell = ''
  let inQuotes = false

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index]
    const nextCharacter = text[index + 1]

    if (character === '"' && inQuotes && nextCharacter === '"') {
      currentCell += '"'
      index += 1
      continue
    }

    if (character === '"') {
      inQuotes = !inQuotes
      continue
    }

    if (character === delimiter && !inQuotes) {
      currentRow.push(currentCell)
      currentCell = ''
      continue
    }

    if ((character === '\n' || character === '\r') && !inQuotes) {
      if (character === '\r' && nextCharacter === '\n') {
        index += 1
      }
      currentRow.push(currentCell)
      rows.push(currentRow)
      currentRow = []
      currentCell = ''
      continue
    }

    currentCell += character
  }

  if (currentCell !== '' || currentRow.length) {
    currentRow.push(currentCell)
    rows.push(currentRow)
  }

  if (!rows.length) return []

  const headers = rows.shift().map((header) => header.trim())
  return rows
    .filter((row) => row.some((cell) => String(cell || '').trim() !== ''))
    .map((row) => headers.reduce((accumulator, header, index) => {
      accumulator[header] = String(row[index] ?? '').trim()
      return accumulator
    }, {}))
}

export function parseDelimitedText(text = '', delimiter = '\t') {
  return parseCsvText(text, delimiter)
}

export function rowsFromWorkbook(arrayBuffer) {
  const workbook = XLSX.read(arrayBuffer, { type: 'array', cellNF: true })
  const workbookRows = []

  workbook.SheetNames.forEach((sheetName) => {
    const worksheet = workbook.Sheets[sheetName]
    if (!worksheet) return
    const [headerRow, ...dataRows] = sheetToRows(worksheet)
    if (!headerRow) return
    const headers = headerRow.map((header) => String(header || '').trim())
    dataRows
      .filter((row) => row.some((cell) => String(cell ?? '').trim() !== ''))
      .forEach((row) => {
        workbookRows.push(headers.reduce((accumulator, header, index) => {
          if (header) accumulator[header] = row[index] ?? ''
          return accumulator
        }, {}))
      })
  })

  return workbookRows
}

export function extractSpreadsheetHeaders(rows = []) {
  return Array.from(
    new Set(
      rows.flatMap((row) => Object.keys(row || {}).map((header) => String(header).trim()).filter(Boolean)),
    ),
  )
}

export function sheetUrlToExportUrl(url = '') {
  const match = String(url).match(/spreadsheets\/d\/([a-zA-Z0-9-_]+)/)
  if (!match) return ''
  const spreadsheetId = match[1]
  const gidMatch = String(url).match(/[?#&]gid=(\d+)/)
  const gid = gidMatch ? gidMatch[1] : '0'
  return `https://docs.google.com/spreadsheets/d/${spreadsheetId}/export?format=csv&gid=${gid}`
}

export async function loadRowsFromSpreadsheetFile(file) {
  const fileName = String(file?.name || '').toLowerCase()

  if (fileName.endsWith('.csv') || fileName.endsWith('.txt')) {
    return {
      rows: parseCsvText(await file.text()),
      sourceLabel: file.name,
    }
  }

  if (fileName.endsWith('.tsv')) {
    return {
      rows: parseDelimitedText(await file.text(), '\t'),
      sourceLabel: file.name,
    }
  }

  if (fileName.endsWith('.xls') || fileName.endsWith('.xlsx') || fileName.endsWith('.xlsm') || fileName.endsWith('.ods')) {
    return {
      rows: rowsFromWorkbook(await file.arrayBuffer()),
      sourceLabel: file.name,
    }
  }

  if (fileName.endsWith('.numbers')) {
    throw new Error('Apple Numbers files are not directly readable here. Export the file as CSV or Excel and upload again.')
  }

  throw new Error('Unsupported spreadsheet type. Use CSV, TSV, XLS, XLSX, XLSM, or ODS.')
}

export async function loadRowsFromGoogleSheet(sheetUrl) {
  const exportUrl = sheetUrlToExportUrl(sheetUrl)
  if (!exportUrl) {
    throw new Error('Paste a valid Google Sheets URL.')
  }

  const response = await fetch(exportUrl)
  if (!response.ok) {
    throw new Error(`Sheet fetch failed: ${response.status}`)
  }

  const text = await response.text()
  const rows = parseCsvText(text)
  return {
    rows,
    sourceLabel: sheetUrl,
  }
}
