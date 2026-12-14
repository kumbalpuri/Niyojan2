import * as XLSX from 'xlsx';
import { normalizeToISODate } from './mb52LockEngine';

export interface ExcelSheetOptions {
  filename: string;
  sheetName: string;
  headers: string[];
  rows: (string | number | boolean | null | undefined)[][];
  columnWidths?: number[];
  guideRows?: [string, string][];
}

export interface ParsedSpreadsheetResult {
  fileName: string;
  sheetName: string;
  headers: string[];
  rows: Record<string, string>[];
  rawRows: string[][];
}

/**
 * Normalizes a spreadsheet column header for flexible matching
 * e.g. "FG Part Number *" -> "fgpartnumber", "Output / Hr" -> "outputhr"
 */
export function normalizeColumnKey(key: string): string {
  return String(key || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

/**
 * Formats an integer Excel serial date (days since 1899-12-30) into YYYY-MM-DD
 * using SheetJS SSF without timezone drift.
 */
export function excelSerialToISODate(serial: number): string {
  if (!Number.isFinite(serial) || serial <= 0) return '';
  try {
    const parsed = XLSX.SSF.parse_date_code(serial);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      const y = String(parsed.y).padStart(4, '0');
      const m = String(parsed.m).padStart(2, '0');
      const d = String(parsed.d).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
  } catch {
    // Fallback below
  }
  const utcMs = Math.round((serial - 25569) * 86400 * 1000);
  const dt = new Date(utcMs);
  return isNaN(dt.getTime()) ? '' : dt.toISOString().slice(0, 10);
}

/**
 * Converts any Excel cell value (serial number, Date object, DD-MM-YYYY, YYYY-MM-DD) into YYYY-MM-DD.
 */
export function normalizeSpreadsheetDate(raw: unknown, fallback = ''): string {
  if (raw === null || raw === undefined || raw === '') return fallback;
  if (raw instanceof Date && !isNaN(raw.getTime())) {
    const y = raw.getFullYear();
    const m = String(raw.getMonth() + 1).padStart(2, '0');
    const d = String(raw.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  if (typeof raw === 'number' && raw > 20000 && raw < 90000) {
    const iso = excelSerialToISODate(raw);
    if (iso) return iso;
  }
  const str = String(raw).trim();
  if (/^\d{5}(\.\d+)?$/.test(str)) {
    const serial = parseFloat(str);
    if (serial > 20000 && serial < 90000) {
      const iso = excelSerialToISODate(serial);
      if (iso) return iso;
    }
  }
  return normalizeToISODate(str) || fallback;
}

/**
 * Safely parses numeric spreadsheet cells (handles commas like "1,250", percentages, whitespace).
 */
export function parseNumericCell(raw: unknown, fallback = 0): number {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : fallback;
  }
  const cleaned = String(raw ?? '')
    .replace(/,/g, '')
    .replace(/%/g, '')
    .trim();
  if (!cleaned) return fallback;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : fallback;
}

/**
 * Downloads a properly sized multi-column .xlsx workbook (template or export).
 * Optionally includes a secondary "Upload_Guide" tab so Sheet 1 stays pure data for round-trip upload.
 */
export function downloadExcelWorkbook(options: ExcelSheetOptions): void {
  const { filename, sheetName, headers, rows, columnWidths, guideRows } = options;

  const cleanRows = rows.map((row) =>
    row.map((cell) => (cell === null || cell === undefined ? '' : cell))
  );

  const aoa: (string | number | boolean)[][] = [headers, ...cleanRows];
  const ws = XLSX.utils.aoa_to_sheet(aoa);

  ws['!cols'] = headers.map((header, idx) => {
    if (columnWidths && columnWidths[idx]) {
      return { wch: columnWidths[idx] };
    }
    const maxDataLen = cleanRows.reduce((max, row) => {
      const len = String(row[idx] ?? '').length;
      return len > max ? len : max;
    }, header.length);
    return { wch: Math.min(46, Math.max(13, maxDataLen + 3)) };
  });

  const wb = XLSX.utils.book_new();
  const safeSheetName = sheetName.replace(/[\\/?*[\]:]/g, '').slice(0, 31) || 'Template';
  XLSX.utils.book_append_sheet(wb, ws, safeSheetName);

  if (guideRows && guideRows.length > 0) {
    const guideSheet = XLSX.utils.aoa_to_sheet([
      ['Column / Field', 'Instructions & Accepted Format'],
      ...guideRows
    ]);
    guideSheet['!cols'] = [{ wch: 28 }, { wch: 76 }];
    XLSX.utils.book_append_sheet(wb, guideSheet, 'Upload_Guide');
  }

  const finalFilename = filename.toLowerCase().endsWith('.xlsx')
    ? filename
    : `${filename}.xlsx`;

  XLSX.writeFile(wb, finalFilename);
}

function matrixToParsedResult(
  rawMatrix: unknown[][],
  fileName: string,
  sheetName: string
): ParsedSpreadsheetResult {
  const nonEmptyRows = rawMatrix
    .map((row) =>
      row.map((cell) => {
        if (cell === null || cell === undefined) return '';
        if (cell instanceof Date && !isNaN(cell.getTime())) {
          return normalizeSpreadsheetDate(cell);
        }
        return String(cell).trim();
      })
    )
    .filter((row) => row.some((c) => c !== ''));

  if (nonEmptyRows.length === 0) {
    return { fileName, sheetName, headers: [], rows: [], rawRows: [] };
  }

  // First non-empty row is headers
  const headers = nonEmptyRows[0];
  const dataRawRows = nonEmptyRows.slice(1);

  const rows: Record<string, string>[] = dataRawRows.map((cells) => {
    const obj: Record<string, string> = {};
    headers.forEach((header, idx) => {
      const value = cells[idx] ?? '';
      if (header) {
        obj[header] = value;
        const normKey = normalizeColumnKey(header);
        if (normKey && !(normKey in obj)) {
          obj[normKey] = value;
        }
      }
      obj[`__col_${idx}`] = value;
    });
    return obj;
  });

  return {
    fileName,
    sheetName,
    headers,
    rows,
    rawRows: dataRawRows
  };
}

/**
 * Parses an uploaded .xlsx, .xls, or .csv File into normalized row objects and raw cell matrices.
 */
export async function parseSpreadsheetFile(file: File): Promise<ParsedSpreadsheetResult> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: false });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    return { fileName: file.name, sheetName: '', headers: [], rows: [], rawRows: [] };
  }
  const worksheet = workbook.Sheets[firstSheetName];
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
    header: 1,
    defval: '',
    raw: true
  });

  return matrixToParsedResult(matrix, file.name, firstSheetName);
}

/**
 * Parses pasted CSV or Tab-Separated (Excel copy-paste) text using SheetJS or delimiter fallback.
 */
export function parsePastedSpreadsheetText(text: string): ParsedSpreadsheetResult {
  const trimmed = text.trim();
  if (!trimmed) {
    return { fileName: 'pasted-data', sheetName: 'Paste', headers: [], rows: [], rawRows: [] };
  }

  // If tabs exist, split TSV explicitly to avoid comma quoting quirks
  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trimEnd())
    .filter((l) => l.trim().length > 0);

  if (lines.length === 0) {
    return { fileName: 'pasted-data', sheetName: 'Paste', headers: [], rows: [], rawRows: [] };
  }

  if (lines[0].includes('\t')) {
    const matrix = lines.map((line) =>
      line.split('\t').map((cell) => cell.replace(/^"|"$/g, '').trim())
    );
    return matrixToParsedResult(matrix, 'pasted-data.tsv', 'Paste');
  }

  const wb = XLSX.read(trimmed, { type: 'string', raw: false });
  const firstSheet = wb.SheetNames[0];
  const ws = wb.Sheets[firstSheet];
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(ws, {
    header: 1,
    defval: '',
    raw: false
  });
  return matrixToParsedResult(matrix, 'pasted-data.csv', 'Paste');
}

/**
 * Retrieves a cell value from a parsed row by trying normalized header aliases first,
 * then partial substring matches, then positional column index fallback.
 */
export function pickSpreadsheetValue(
  row: Record<string, string>,
  aliases: string[],
  fallbackColIdx?: number
): string {
  for (const alias of aliases) {
    if (alias in row && row[alias] !== '') {
      return row[alias];
    }
    const normAlias = normalizeColumnKey(alias);
    if (normAlias in row && row[normAlias] !== '') {
      return row[normAlias];
    }
  }

  // Substring match against normalized keys
  const keys = Object.keys(row).filter((k) => !k.startsWith('__col_'));
  for (const alias of aliases) {
    const normAlias = normalizeColumnKey(alias);
    if (!normAlias) continue;
    const matchedKey = keys.find((k) => normalizeColumnKey(k).includes(normAlias));
    if (matchedKey && row[matchedKey] !== '') {
      return row[matchedKey];
    }
  }

  if (fallbackColIdx !== undefined) {
    return row[`__col_${fallbackColIdx}`] ?? '';
  }

  return '';
}
