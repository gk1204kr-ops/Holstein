// Pure-JS RFC-4180 CSV parser & generator for offline/mobile import & export

export interface ParsedCsv {
  headers: string[];
  rows: string[][];
}

export interface CsvMappingError {
  row: number;
  message: string;
}

export function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function generateCsv(
  columns: { key: string; label: string }[],
  rows: Record<string, unknown>[],
): string {
  const headerLine = columns.map((c) => escapeCsvCell(c.label)).join(',');
  const dataLines = rows.map((row) =>
    columns.map((c) => escapeCsvCell(row[c.key])).join(','),
  );
  return [headerLine, ...dataLines].join('\n');
}

export function parseCsvText(csvText: string): ParsedCsv {
  const text = csvText.replace(/^\uFEFF/, '').trim();
  if (!text) return { headers: [], rows: [] };

  const matrix: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell.trim());
      if (row.some((v) => v.length > 0)) matrix.push(row);
      row = [];
      cell = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell.trim());
      if (row.some((v) => v.length > 0)) matrix.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  row.push(cell.trim());
  if (row.some((v) => v.length > 0)) matrix.push(row);

  if (matrix.length === 0) return { headers: [], rows: [] };
  const [headers, ...rows] = matrix;
  return { headers: headers.map((h) => h.trim()), rows };
}

export function mapCsvToObjects(
  parsed: ParsedCsv,
  fieldToHeaderMap: Record<string, string>,
  requiredFields: string[],
  duplicateCheckKey?: string,
  existingKeys?: Set<string>,
): {
  validRows: Record<string, string>[];
  errors: CsvMappingError[];
} {
  const headerIndex = new Map<string, number>();
  parsed.headers.forEach((h, idx) => {
    headerIndex.set(h.toLowerCase(), idx);
  });

  const validRows: Record<string, string>[] = [];
  const errors: CsvMappingError[] = [];
  const seenKeys = new Set<string>(existingKeys ? Array.from(existingKeys) : []);

  parsed.rows.forEach((cells, idx) => {
    const rowNumber = idx + 2;
    const obj: Record<string, string> = {};

    Object.entries(fieldToHeaderMap).forEach(([targetField, csvHeader]) => {
      if (!csvHeader) return;
      const colIdx = headerIndex.get(csvHeader.toLowerCase());
      if (colIdx !== undefined && cells[colIdx] !== undefined) {
        obj[targetField] = cells[colIdx].trim();
      }
    });

    const missing = requiredFields.filter((f) => !obj[f] || !obj[f].trim());
    if (missing.length > 0) {
      errors.push({
        row: rowNumber,
        message: `Missing required field(s): ${missing.join(', ')}`,
      });
      return;
    }

    if (duplicateCheckKey && obj[duplicateCheckKey]) {
      const normalized = obj[duplicateCheckKey].trim().toLowerCase();
      if (seenKeys.has(normalized)) {
        errors.push({
          row: rowNumber,
          message: `Duplicate ${duplicateCheckKey}: "${obj[duplicateCheckKey]}"`,
        });
        return;
      }
      seenKeys.add(normalized);
    }

    validRows.push(obj);
  });

  return { validRows, errors };
}
