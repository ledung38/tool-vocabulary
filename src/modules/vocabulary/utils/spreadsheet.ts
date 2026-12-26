import * as XLSX from "xlsx";
import { EXPORT_HEADERS, normalizeStatus, normalizeWordId } from "../constants";
import { ImportSummary, VocabItem } from "../types";

type ColumnKey =
  | "stt"
  | "word"
  | "level"
  | "partOfSpeech"
  | "ipa"
  | "vnPronunciation"
  | "meaning"
  | "context"
  | "synonymsAntonyms"
  | "example"
  | "status";

const EXACT_ONLY_ALIASES = new Set(["stt", "no", "no.", "#", "us", "vn", "pos"]);

const HEADER_ALIASES: Record<ColumnKey, string[]> = {
  stt: [
    "stt",
    "số thứ tự",
    "so thu tu",
    "thứ tự",
    "thu tu",
    "no",
    "no.",
    "#",
    "index",
  ],
  word: ["từ vựng", "tu vung", "word", "vocabulary", "vocab", "term"],
  level: ["level", "trình độ", "trinh do", "cefr"],
  partOfSpeech: [
    "từ loại",
    "tu loai",
    "pos",
    "part of speech",
    "type",
    "loại từ",
  ],
  ipa: ["phát âm (us)", "phat am (us)", "phát âm", "phat am", "ipa", "us"],
  vnPronunciation: [
    "tiếng âm (vn)",
    "tieng am (vn)",
    "phiên âm",
    "phien am",
    "tiếng âm",
    "vn",
  ],
  meaning: ["nghĩa", "nghia", "meaning", "định nghĩa", "dinh nghia"],
  context: [
    "hoàn cảnh sử dụng",
    "hoan canh su dung",
    "hoàn cảnh",
    "context",
    "usage",
  ],
  synonymsAntonyms: [
    "đồng / trái nghĩa",
    "dong / trai nghia",
    "đồng/trái nghĩa",
    "đồng nghĩa",
    "synonyms",
    "syn/ant",
  ],
  example: ["ví dụ", "vi du", "example", "examples"],
  status: ["status", "trạng thái", "trang thai"],
};

const POSITIONAL_KEYS: ColumnKey[] = [
  "word",
  "level",
  "partOfSpeech",
  "ipa",
  "vnPronunciation",
  "meaning",
  "context",
  "synonymsAntonyms",
  "example",
  "status",
];

function normalizeHeader(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function matchesAlias(header: string, alias: string): boolean {
  if (EXACT_ONLY_ALIASES.has(alias)) {
    return header === alias;
  }
  return header === alias || header.includes(alias);
}

function detectColumnMapping(
  headerRow: unknown[],
  sampleDataRow?: unknown[],
): Partial<Record<ColumnKey, number>> {
  const mapping: Partial<Record<ColumnKey, number>> = {};
  const normalizedHeaders = headerRow.map(normalizeHeader);

  (Object.keys(HEADER_ALIASES) as ColumnKey[]).forEach((key) => {
    const aliases = HEADER_ALIASES[key];
    const index = normalizedHeaders.findIndex((h) =>
      aliases.some((alias) => matchesAlias(h, alias)),
    );
    if (index !== -1) {
      mapping[key] = index;
    }
  });

  // Fallback to positional schema if headers are missing/custom
  const matchedCount = Object.keys(mapping).length;
  if (matchedCount < 2) {
    const positional: Partial<Record<ColumnKey, number>> = {};
    const firstCell = String(sampleDataRow?.[0] ?? "").trim();
    const startsWithNumber = /^\d+$/.test(firstCell);
    const offset = startsWithNumber ? 1 : 0;
    if (startsWithNumber) {
      positional.stt = 0;
    }
    POSITIONAL_KEYS.forEach((key, idx) => {
      positional[key] = idx + offset;
    });
    return positional;
  }

  // Fill any unmapped non-stt columns positionally if not already used
  const usedIndices = new Set(Object.values(mapping));
  const offset = mapping.stt === 0 ? 1 : 0;
  POSITIONAL_KEYS.forEach((key, idx) => {
    const candidateIdx = idx + offset;
    if (mapping[key] === undefined && !usedIndices.has(candidateIdx)) {
      mapping[key] = candidateIdx;
    }
  });

  return mapping;
}

function cellToString(row: unknown[], index: number | undefined): string {
  if (index === undefined || index < 0 || index >= row.length) return "";
  const val = row[index];
  if (val === null || val === undefined) return "";
  return String(val).trim();
}

export interface DuplicateRowInfo {
  rowNumber: number;
  firstRowNumber: number;
  word: string;
}

export interface ParseResult {
  items: VocabItem[];
  totalDataRows: number;
  emptyWordRowNumbers: number[];
  duplicateRows: DuplicateRowInfo[];
}

function parseCsvToMatrix(csvText: string): string[][] {
  const text = csvText.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\r") {
      if (text[i + 1] === "\n") {
        i++;
      }
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows;
}

function parseRowsToVocabWithReport(rows: unknown[][]): ParseResult {
  if (!rows.length) {
    return {
      items: [],
      totalDataRows: 0,
      emptyWordRowNumbers: [],
      duplicateRows: [],
    };
  }

  // Find first non-empty row as header
  let headerRowIdx = 0;
  while (
    headerRowIdx < rows.length &&
    rows[headerRowIdx].every((cell) => String(cell ?? "").trim() === "")
  ) {
    headerRowIdx++;
  }

  if (headerRowIdx >= rows.length) {
    return {
      items: [],
      totalDataRows: 0,
      emptyWordRowNumbers: [],
      duplicateRows: [],
    };
  }

  const headerRow = rows[headerRowIdx];

  // Check if headerRow is actually data (no recognized header text)
  const looksLikeHeader = headerRow.some((cell) => {
    const h = normalizeHeader(cell);
    return (
      HEADER_ALIASES.word.includes(h) ||
      HEADER_ALIASES.meaning.includes(h) ||
      HEADER_ALIASES.level.includes(h) ||
      HEADER_ALIASES.stt.includes(h)
    );
  });

  const startIdx = looksLikeHeader ? headerRowIdx + 1 : headerRowIdx;
  const mapping = detectColumnMapping(headerRow, rows[startIdx]);
  const now = Date.now();
  const seen = new Map<string, { item: VocabItem; rowNumber: number }>();
  const emptyWordRowNumbers: number[] = [];
  const duplicateRows: DuplicateRowInfo[] = [];
  let totalDataRows = 0;
  let seq = 0;

  for (let i = startIdx; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.length === 0) continue;

    // Ignore completely blank rows
    const isCompletelyBlank = row.every(
      (cell) => String(cell ?? "").trim() === "",
    );
    if (isCompletelyBlank) continue;

    totalDataRows++;
    const rowNumber = i + 1;

    const word = cellToString(row, mapping.word);
    if (!word) {
      emptyWordRowNumbers.push(rowNumber);
      continue;
    }

    const meaning = cellToString(row, mapping.meaning);
    const id = normalizeWordId(word, meaning);
    if (!id) {
      emptyWordRowNumbers.push(rowNumber);
      continue;
    }

    const existingEntry = seen.get(id);
    if (existingEntry) {
      duplicateRows.push({
        rowNumber,
        firstRowNumber: existingEntry.rowNumber,
        word,
      });
      continue;
    }

    seq++;
    const rawStt = cellToString(row, mapping.stt);
    const parsedStt = rawStt ? Number.parseInt(rawStt, 10) : Number.NaN;
    const stt = Number.isFinite(parsedStt) && parsedStt > 0 ? parsedStt : seq;

    const item: VocabItem = {
      id,
      stt,
      word,
      level: cellToString(row, mapping.level).toUpperCase() || "Khác",
      partOfSpeech: cellToString(row, mapping.partOfSpeech),
      ipa: cellToString(row, mapping.ipa),
      vnPronunciation: cellToString(row, mapping.vnPronunciation),
      meaning,
      context: cellToString(row, mapping.context),
      synonymsAntonyms: cellToString(row, mapping.synonymsAntonyms),
      example: cellToString(row, mapping.example),
      status: normalizeStatus(cellToString(row, mapping.status)),
      updatedAt: now,
    };

    seen.set(id, { item, rowNumber });
  }

  return {
    items: Array.from(seen.values())
      .map((entry) => entry.item)
      .sort((a, b) => a.stt - b.stt),
    totalDataRows,
    emptyWordRowNumbers,
    duplicateRows,
  };
}

export async function parseSpreadsheetFileWithReport(
  file: File,
): Promise<ParseResult> {
  const lowerName = file.name.toLowerCase();
  if (lowerName.endsWith(".csv") || file.type === "text/csv") {
    const text = await file.text();
    return parseCsvTextWithReport(text);
  }

  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array" });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    return {
      items: [],
      totalDataRows: 0,
      emptyWordRowNumbers: [],
      duplicateRows: [],
    };
  }

  const worksheet = workbook.Sheets[firstSheetName];
  const rows = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
    header: 1,
    defval: "",
    blankrows: true,
  });

  return parseRowsToVocabWithReport(rows);
}

export async function parseSpreadsheetFile(file: File): Promise<VocabItem[]> {
  const res = await parseSpreadsheetFileWithReport(file);
  return res.items;
}

export function parseCsvTextWithReport(csvText: string): ParseResult {
  const rows = parseCsvToMatrix(csvText);
  return parseRowsToVocabWithReport(rows);
}

export function parseCsvText(csvText: string): VocabItem[] {
  return parseCsvTextWithReport(csvText).items;
}

export function mergeVocabLists(
  existing: VocabItem[],
  incoming: VocabItem[],
  mode: "merge" | "replace",
): { items: VocabItem[]; summary: ImportSummary } {
  if (mode === "replace") {
    return {
      items: incoming,
      summary: {
        totalParsed: incoming.length,
        added: incoming.length,
        skippedDuplicates: 0,
        replaced: true,
      },
    };
  }

  const map = new Map<string, VocabItem>(existing.map((w) => [w.id, w]));
  let added = 0;
  let skippedDuplicates = 0;

  for (const item of incoming) {
    if (map.has(item.id)) {
      skippedDuplicates++;
    } else {
      map.set(item.id, item);
      added++;
    }
  }

  return {
    items: Array.from(map.values()).sort((a, b) => (a.stt ?? 0) - (b.stt ?? 0)),
    summary: {
      totalParsed: incoming.length,
      added,
      skippedDuplicates,
      replaced: false,
    },
  };
}

function sortByStt(items: VocabItem[]): VocabItem[] {
  return [...items].sort((a, b) => {
    const sa = a.stt ?? Number.MAX_SAFE_INTEGER;
    const sb = b.stt ?? Number.MAX_SAFE_INTEGER;
    if (sa !== sb) return sa - sb;
    return a.word.localeCompare(b.word);
  });
}

function toExportRows(items: VocabItem[]): (string | number)[][] {
  const sorted = sortByStt(items);
  return [
    [...EXPORT_HEADERS],
    ...sorted.map((w, idx) => [
      w.stt && w.stt > 0 ? w.stt : idx + 1,
      w.word,
      w.level === "Khác" ? "" : w.level,
      w.partOfSpeech,
      w.ipa,
      w.vnPronunciation,
      w.meaning,
      w.context,
      w.synonymsAntonyms,
      w.example,
      w.status,
    ]),
  ];
}

function buildWorkbook(items: VocabItem[]): XLSX.WorkBook {
  const worksheet = XLSX.utils.aoa_to_sheet(toExportRows(items));
  worksheet["!cols"] = [
    { wch: 7 },
    { wch: 22 },
    { wch: 8 },
    { wch: 12 },
    { wch: 18 },
    { wch: 18 },
    { wch: 28 },
    { wch: 36 },
    { wch: 28 },
    { wch: 40 },
    { wch: 10 },
  ];
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Vocabulary");
  return workbook;
}

export function buildVocabXlsxBuffer(items: VocabItem[]): Uint8Array {
  const workbook = buildWorkbook(items);
  const raw = XLSX.write(workbook, {
    type: "array",
    bookType: "xlsx",
  }) as ArrayBuffer | Uint8Array | number[];
  return raw instanceof Uint8Array ? raw : new Uint8Array(raw);
}

export function buildVocabCsvContent(items: VocabItem[]): string {
  const worksheet = XLSX.utils.aoa_to_sheet(toExportRows(items));
  return "\uFEFF" + XLSX.utils.sheet_to_csv(worksheet);
}

export function exportVocabToXlsx(items: VocabItem[], filename?: string): void {
  const workbook = buildWorkbook(items);
  const dateStamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(workbook, filename ?? `vocabulary-${dateStamp}.xlsx`);
}

export function exportVocabToCsv(items: VocabItem[], filename?: string): void {
  const csvContent = buildVocabCsvContent(items);
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const dateStamp = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = filename ?? `vocabulary-${dateStamp}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
