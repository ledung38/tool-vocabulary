import * as XLSX from "xlsx";
import { EXPORT_HEADERS, normalizeStatus, normalizeWordId } from "../constants";
import { ImportSummary, VocabItem } from "../types";

type ColumnKey =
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

const HEADER_ALIASES: Record<ColumnKey, string[]> = {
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

function detectColumnMapping(headerRow: unknown[]): Record<ColumnKey, number> {
  const mapping: Partial<Record<ColumnKey, number>> = {};
  const normalizedHeaders = headerRow.map(normalizeHeader);

  (Object.keys(HEADER_ALIASES) as ColumnKey[]).forEach((key) => {
    const aliases = HEADER_ALIASES[key];
    const index = normalizedHeaders.findIndex((h) =>
      aliases.some((alias) => h === alias || h.includes(alias)),
    );
    if (index !== -1) {
      mapping[key] = index;
    }
  });

  // Fallback to positional 10-column schema if headers are missing/custom
  const matchedCount = Object.keys(mapping).length;
  if (matchedCount < 2) {
    const positional: Partial<Record<ColumnKey, number>> = {};
    POSITIONAL_KEYS.forEach((key, idx) => {
      positional[key] = idx;
    });
    return positional as Record<ColumnKey, number>;
  }

  // Fill any unmapped columns positionally if not already used
  const usedIndices = new Set(Object.values(mapping));
  POSITIONAL_KEYS.forEach((key, idx) => {
    if (mapping[key] === undefined && !usedIndices.has(idx)) {
      mapping[key] = idx;
    }
  });

  return mapping as Record<ColumnKey, number>;
}

function cellToString(row: unknown[], index: number | undefined): string {
  if (index === undefined || index < 0 || index >= row.length) return "";
  const val = row[index];
  if (val === null || val === undefined) return "";
  return String(val).trim();
}

function parseRowsToVocab(rows: unknown[][]): VocabItem[] {
  if (!rows.length) return [];

  // Find first non-empty row as header
  let headerRowIdx = 0;
  while (
    headerRowIdx < rows.length &&
    rows[headerRowIdx].every((cell) => String(cell ?? "").trim() === "")
  ) {
    headerRowIdx++;
  }

  if (headerRowIdx >= rows.length) return [];

  const headerRow = rows[headerRowIdx];
  const mapping = detectColumnMapping(headerRow);

  // Check if headerRow is actually data (no recognized header text)
  const looksLikeHeader = headerRow.some((cell) => {
    const h = normalizeHeader(cell);
    return (
      HEADER_ALIASES.word.includes(h) ||
      HEADER_ALIASES.meaning.includes(h) ||
      HEADER_ALIASES.level.includes(h)
    );
  });

  const startIdx = looksLikeHeader ? headerRowIdx + 1 : headerRowIdx;
  const now = Date.now();
  const seen = new Map<string, VocabItem>();

  for (let i = startIdx; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.length === 0) continue;

    const word = cellToString(row, mapping.word);
    if (!word) continue;

    const id = normalizeWordId(word);
    if (!id || seen.has(id)) continue;

    const item: VocabItem = {
      id,
      word,
      level: cellToString(row, mapping.level).toUpperCase() || "Khác",
      partOfSpeech: cellToString(row, mapping.partOfSpeech),
      ipa: cellToString(row, mapping.ipa),
      vnPronunciation: cellToString(row, mapping.vnPronunciation),
      meaning: cellToString(row, mapping.meaning),
      context: cellToString(row, mapping.context),
      synonymsAntonyms: cellToString(row, mapping.synonymsAntonyms),
      example: cellToString(row, mapping.example),
      status: normalizeStatus(cellToString(row, mapping.status)),
      updatedAt: now,
    };

    seen.set(id, item);
  }

  return Array.from(seen.values());
}

export async function parseSpreadsheetFile(file: File): Promise<VocabItem[]> {
  const lowerName = file.name.toLowerCase();
  if (lowerName.endsWith(".csv") || file.type === "text/csv") {
    const text = await file.text();
    return parseCsvText(text);
  }

  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array" });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) return [];

  const worksheet = workbook.Sheets[firstSheetName];
  const rows = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
    header: 1,
    defval: "",
    blankrows: false,
  });

  return parseRowsToVocab(rows);
}

export function parseCsvText(csvText: string): VocabItem[] {
  // Strip UTF-8 BOM if present
  const cleaned = csvText.replace(/^\uFEFF/, "");
  const workbook = XLSX.read(cleaned, { type: "string", raw: true });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) return [];

  const worksheet = workbook.Sheets[firstSheetName];
  const rows = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
    header: 1,
    defval: "",
    blankrows: false,
  });

  return parseRowsToVocab(rows);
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
    items: Array.from(map.values()),
    summary: {
      totalParsed: incoming.length,
      added,
      skippedDuplicates,
      replaced: false,
    },
  };
}

function toExportRows(items: VocabItem[]): string[][] {
  return [
    [...EXPORT_HEADERS],
    ...items.map((w) => [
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

export function exportVocabToXlsx(items: VocabItem[], filename?: string): void {
  const worksheet = XLSX.utils.aoa_to_sheet(toExportRows(items));
  worksheet["!cols"] = [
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
  const dateStamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(workbook, filename ?? `vocabulary-${dateStamp}.xlsx`);
}

export function exportVocabToCsv(items: VocabItem[], filename?: string): void {
  const worksheet = XLSX.utils.aoa_to_sheet(toExportRows(items));
  const csvContent = "\uFEFF" + XLSX.utils.sheet_to_csv(worksheet);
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
