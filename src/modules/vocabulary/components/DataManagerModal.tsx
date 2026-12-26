"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FileSpreadsheet,
  Link2,
  Loader2,
  Save,
  Sparkles,
  Trash2,
  Unlink,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { DEFAULT_GOOGLE_SHEET_URL } from "../constants";
import { ImportSummary, VocabItem } from "../types";
import {
  exportVocabToCsv,
  exportVocabToXlsx,
  parseCsvTextWithReport,
  ParseResult,
  parseSpreadsheetFileWithReport,
} from "../utils/spreadsheet";

const APPS_SCRIPT_SNIPPET = `function doPost(e) {
  try {
    var payload = JSON.parse(e.postData.contents);
    var word = String(payload.word || "").trim().toLowerCase().replace(/\\s+/g, " ");
    var meaning = String(payload.meaning || "").trim().toLowerCase().replace(/\\s+/g, " ");
    var status = String(payload.status || "");
    var gid = String(payload.gid || "");

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheets()[0];
    if (gid) {
      var sheets = ss.getSheets();
      for (var s = 0; s < sheets.length; s++) {
        if (String(sheets[s].getSheetId()) === gid) {
          sheet = sheets[s];
          break;
        }
      }
    }

    var values = sheet.getDataRange().getValues();
    if (!values.length) {
      return jsonOut({ ok: false, error: "Sheet trống" });
    }

    var headers = values[0].map(function (h) {
      return String(h || "").trim().toLowerCase();
    });
    var wordCol = headers.findIndex(function (h) {
      return h.indexOf("từ vựng") !== -1 || h === "word" || h === "vocabulary";
    });
    var meaningCol = headers.findIndex(function (h) {
      return h.indexOf("nghĩa") !== -1 || h === "meaning";
    });
    var statusCol = headers.findIndex(function (h) {
      return h === "status" || h.indexOf("trạng thái") !== -1;
    });

    if (wordCol === -1 || statusCol === -1) {
      return jsonOut({ ok: false, error: "Không tìm thấy cột Từ vựng hoặc status" });
    }

    var fallbackRow = -1;
    for (var r = 1; r < values.length; r++) {
      var cellWord = String(values[r][wordCol] || "").trim().toLowerCase().replace(/\\s+/g, " ");
      if (cellWord !== word) continue;
      if (fallbackRow === -1) fallbackRow = r + 1;

      if (meaning && meaningCol !== -1) {
        var cellMeaning = String(values[r][meaningCol] || "").trim().toLowerCase().replace(/\\s+/g, " ");
        if (cellMeaning === meaning) {
          sheet.getRange(r + 1, statusCol + 1).setValue(status);
          return jsonOut({ ok: true, row: r + 1, word: payload.word, status: status });
        }
      } else {
        sheet.getRange(r + 1, statusCol + 1).setValue(status);
        return jsonOut({ ok: true, row: r + 1, word: payload.word, status: status });
      }
    }

    if (fallbackRow !== -1) {
      sheet.getRange(fallbackRow, statusCol + 1).setValue(status);
      return jsonOut({ ok: true, row: fallbackRow, word: payload.word, status: status });
    }

    return jsonOut({ ok: false, error: "Không tìm thấy từ: " + payload.word });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err) });
  }
}

function jsonOut(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}`;

interface DataManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  words: VocabItem[];
  lastSheetUrl: string;
  sheetWebhookUrl: string;
  onSaveSheetWebhookUrl: (url: string) => void;
  onImportWords: (
    incoming: VocabItem[],
    mode: "merge" | "replace",
  ) => Promise<ImportSummary>;
  onSaveSheetUrl: (url: string) => void;
  onLoadSampleData: () => Promise<void>;
  onClearAll: () => Promise<void>;
}

export function DataManagerModal({
  isOpen,
  onClose,
  words,
  lastSheetUrl,
  sheetWebhookUrl,
  onSaveSheetWebhookUrl,
  onImportWords,
  onSaveSheetUrl,
  onLoadSampleData,
  onClearAll,
}: DataManagerModalProps) {
  const [importMode, setImportMode] = useState<"merge" | "replace">("merge");
  const [sheetUrl, setSheetUrl] = useState(
    lastSheetUrl || DEFAULT_GOOGLE_SHEET_URL,
  );
  const [webhookInput, setWebhookInput] = useState(sheetWebhookUrl);
  const [showScriptGuide, setShowScriptGuide] = useState(false);
  const [isLoadingSheet, setIsLoadingSheet] = useState(false);
  const [isParsingFile, setIsParsingFile] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [lastParseReport, setLastParseReport] = useState<ParseResult | null>(
    null,
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setWebhookInput(sheetWebhookUrl);
  }, [sheetWebhookUrl]);

  if (!isOpen) return null;

  const handleSaveWebhook = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = webhookInput.trim();
    if (
      trimmed &&
      !trimmed.startsWith("https://script.google.com/macros/s/")
    ) {
      toast.error(
        "URL Apps Script phải bắt đầu bằng https://script.google.com/macros/s/...",
      );
      return;
    }
    onSaveSheetWebhookUrl(trimmed);
    toast.success(
      trimmed
        ? "Đã bật cập nhật trực tiếp từng ô status lên Google Sheet!"
        : "Đã tắt cập nhật trực tiếp lên Google Sheet.",
    );
  };

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(APPS_SCRIPT_SNIPPET);
      toast.success("Đã copy đoạn Apps Script!");
    } catch {
      toast.error("Không thể copy tự động, hãy bôi đen và copy thủ công.");
    }
  };

  const handleFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setIsParsingFile(true);
    try {
      const report = await parseSpreadsheetFileWithReport(file);
      if (report.items.length === 0) {
        toast.error(
          "Không tìm thấy từ vựng hợp lệ trong file. Hãy kiểm tra lại các cột chuẩn.",
        );
        return;
      }
      const summary = await onImportWords(report.items, importMode);
      const skippedInFile =
        report.duplicateRows.length + report.emptyWordRowNumbers.length;
      toast.success(
        summary.replaced
          ? `Đã thay thế kho từ bằng ${summary.added} từ từ ${file.name}${skippedInFile > 0 ? ` (bỏ qua ${skippedInFile} dòng trùng/trống trong file)` : ""}.`
          : `Đã thêm ${summary.added} từ mới (bỏ qua ${summary.skippedDuplicates} từ đã có${skippedInFile > 0 ? `, ${skippedInFile} dòng trùng/trống trong file` : ""}).`,
      );
      if (skippedInFile > 0) {
        setLastParseReport(report);
      } else {
        setLastParseReport(null);
        onClose();
      }
    } catch (err) {
      toast.error(
        err instanceof Error
          ? `Lỗi đọc file: ${err.message}`
          : "Không thể đọc file Excel/CSV.",
      );
    } finally {
      setIsParsingFile(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleFetchGoogleSheet = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = sheetUrl.trim();
    if (!trimmed) {
      toast.error("Vui lòng nhập đường dẫn Google Sheets.");
      return;
    }

    setIsLoadingSheet(true);
    try {
      const res = await fetch(`/api/sheets?url=${encodeURIComponent(trimmed)}`);
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(
          data?.error ?? `Không thể tải Google Sheets (HTTP ${res.status})`,
        );
      }

      const csvText = await res.text();
      const report = parseCsvTextWithReport(csvText);
      if (report.items.length === 0) {
        toast.error("Google Sheets không có dữ liệu từ vựng hợp lệ.");
        return;
      }

      onSaveSheetUrl(trimmed);
      const summary = await onImportWords(report.items, importMode);
      const skippedInFile =
        report.duplicateRows.length + report.emptyWordRowNumbers.length;
      toast.success(
        summary.replaced
          ? `Đã nạp ${summary.added} từ từ Google Sheets${skippedInFile > 0 ? ` (bỏ qua ${skippedInFile} dòng trùng/trống)` : ""}.`
          : `Đã gộp ${summary.added} từ mới từ Google Sheets (bỏ qua ${summary.skippedDuplicates} từ đã có${skippedInFile > 0 ? `, ${skippedInFile} dòng trùng/trống trong Sheet` : ""}).`,
      );
      if (skippedInFile > 0) {
        setLastParseReport(report);
      } else {
        setLastParseReport(null);
        onClose();
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Lỗi khi tải Google Sheets.",
      );
    } finally {
      setIsLoadingSheet(false);
    }
  };

  const handleClear = async () => {
    await onClearAll();
    setConfirmClear(false);
    toast.success("Đã xóa toàn bộ kho từ vựng.");
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="data-manager-title"
    >
      <div className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-border bg-card p-6 shadow-2xl">
        {/* Header */}
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2
              id="data-manager-title"
              className="text-xl font-bold text-card-foreground"
            >
              Quản lý dữ liệu từ vựng
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Lưu trữ lâu dài bằng IndexedDB (hiện có{" "}
              <strong className="text-foreground">{words.length}</strong> từ).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Import Mode Selector */}
        <div className="mb-5 rounded-xl border border-border bg-muted/40 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Chế độ nhập dữ liệu
            </span>
            <div className="inline-flex rounded-lg border border-border bg-background p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setImportMode("merge")}
                className={`rounded-md px-3 py-1.5 font-medium transition-colors ${
                  importMode === "merge"
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Gộp thêm (tránh trùng)
              </button>
              <button
                type="button"
                onClick={() => setImportMode("replace")}
                className={`rounded-md px-3 py-1.5 font-medium transition-colors ${
                  importMode === "replace"
                    ? "bg-destructive text-destructive-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Thay thế toàn bộ
              </button>
            </div>
          </div>
        </div>

        {/* Skipped / Duplicate Row Report */}
        {lastParseReport && (
          <div className="mb-5 space-y-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs">
            <div className="flex items-center justify-between gap-2">
              <p className="font-semibold text-amber-800 dark:text-amber-300">
                Báo cáo đọc dữ liệu: {lastParseReport.items.length} /{" "}
                {lastParseReport.totalDataRows} dòng có dữ liệu hợp lệ
              </p>
              <button
                type="button"
                onClick={() => setLastParseReport(null)}
                className="text-[11px] font-medium text-muted-foreground hover:text-foreground"
              >
                Ẩn báo cáo
              </button>
            </div>
            {lastParseReport.emptyWordRowNumbers.length > 0 && (
              <p className="text-muted-foreground">
                •{" "}
                <strong className="text-foreground">
                  {lastParseReport.emptyWordRowNumbers.length} dòng trống cột Từ
                  vựng
                </strong>{" "}
                (dòng:{" "}
                {lastParseReport.emptyWordRowNumbers.slice(0, 15).join(", ")}
                {lastParseReport.emptyWordRowNumbers.length > 15 ? ", ..." : ""}
                )
              </p>
            )}
            {lastParseReport.duplicateRows.length > 0 && (
              <div className="space-y-1">
                <p className="text-muted-foreground">
                  •{" "}
                  <strong className="text-foreground">
                    {lastParseReport.duplicateRows.length} dòng bị trùng cả Từ
                    vựng lẫn Nghĩa
                  </strong>{" "}
                  (không phân biệt hoa/thường — app giữ lần xuất hiện đầu tiên):
                </p>
                <div className="max-h-36 overflow-y-auto rounded-lg border border-border bg-card p-2 font-mono text-[11px] text-foreground">
                  {lastParseReport.duplicateRows.map((d) => (
                    <div key={`${d.rowNumber}-${d.word}`}>
                      Dòng {d.rowNumber}: &ldquo;{d.word}&rdquo; (trùng dòng{" "}
                      {d.firstRowNumber})
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="space-y-5">
          {/* 1. Google Sheets Import */}
          <form
            onSubmit={handleFetchGoogleSheet}
            className="rounded-xl border border-border bg-background p-4"
          >
            <div className="mb-2 flex items-center justify-between gap-2">
              <label
                htmlFor="gsheet-url"
                className="flex items-center gap-2 text-sm font-semibold text-foreground"
              >
                <Link2 className="h-4 w-4 text-primary" />
                Nạp từ Google Sheets (link chia sẻ hoặc publish CSV)
              </label>
              <button
                type="button"
                onClick={() => setSheetUrl(DEFAULT_GOOGLE_SHEET_URL)}
                className="text-xs font-medium text-primary hover:underline"
              >
                Dùng link sheet-3
              </button>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                id="gsheet-url"
                type="url"
                value={sheetUrl}
                onChange={(e) => setSheetUrl(e.target.value)}
                placeholder="https://docs.google.com/spreadsheets/d/..."
                className="flex-1 rounded-xl border border-border bg-card px-3.5 py-2 text-sm text-foreground outline-none transition-colors focus:border-primary"
              />
              <button
                type="submit"
                disabled={isLoadingSheet}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
              >
                {isLoadingSheet ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Download className="h-4 w-4" />
                )}
                <span>Tải Sheet</span>
              </button>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Hỗ trợ cả link Google Sheets chia sẻ công khai (
              <code>/edit?gid=...</code>) lẫn link đã Publish CSV (
              <code>/pub?output=csv</code>).
            </p>
          </form>

          {/* 1b. Direct 1-cell Status Update to Google Sheets (Apps Script, no API key) */}
          <form
            onSubmit={handleSaveWebhook}
            className="space-y-3 rounded-xl border border-border bg-background p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="gsheet-webhook-url"
                className="flex items-center gap-2 text-sm font-semibold text-foreground"
              >
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                Cập nhật trực tiếp từng ô <code>status</code> lên Google Sheet
                (không cần API key)
              </label>
              <button
                type="button"
                onClick={() => setShowScriptGuide((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                <span>Hướng dẫn &amp; Apps Script</span>
                {showScriptGuide ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                id="gsheet-webhook-url"
                type="url"
                value={webhookInput}
                onChange={(e) => setWebhookInput(e.target.value)}
                placeholder="https://script.google.com/macros/s/.../exec"
                className="flex-1 rounded-xl border border-border bg-card px-3.5 py-2 text-sm text-foreground outline-none transition-colors focus:border-primary"
              />
              <div className="flex gap-1.5">
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>Lưu URL</span>
                </button>
                {sheetWebhookUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setWebhookInput("");
                      onSaveSheetWebhookUrl("");
                      toast.info("Đã ngắt kết nối cập nhật Google Sheet.");
                    }}
                    className="inline-flex items-center justify-center gap-1 rounded-xl border border-border bg-card px-3 py-2 text-xs font-medium text-muted-foreground hover:text-foreground"
                  >
                    <Unlink className="h-3.5 w-3.5" />
                    <span>Tắt</span>
                  </button>
                )}
              </div>
            </div>

            <p className="text-xs text-muted-foreground">
              {sheetWebhookUrl ? (
                <span className="font-medium text-emerald-600 dark:text-emerald-400">
                  Đang bật: Khi bạn bấm Pass / Later / FALSE cho 1 từ, app sẽ
                  chỉ đổi đúng 1 ô status của từ đó trên Google Sheet (giữ
                  nguyên toàn bộ format &amp; Version History).
                </span>
              ) : (
                "Chỉ sửa đúng 1 ô status của từ bạn bấm (không ghi đè cả file, giữ nguyên diff & Version History trên Google Sheets)."
              )}
            </p>

            {showScriptGuide && (
              <div className="space-y-2 rounded-lg border border-border bg-muted/40 p-3 text-xs">
                <ol className="list-decimal space-y-1 pl-4 text-muted-foreground">
                  <li>
                    Mở Google Sheet của bạn → chọn{" "}
                    <strong className="text-foreground">
                      Extensions → Apps Script
                    </strong>
                    .
                  </li>
                  <li>
                    Dán đoạn code bên dưới vào, bấm{" "}
                    <strong className="text-foreground">
                      Deploy → New deployment → Web app
                    </strong>
                    .
                  </li>
                  <li>
                    Chọn <strong className="text-foreground">Execute as: Me</strong>{" "}
                    và{" "}
                    <strong className="text-foreground">
                      Who has access: Anyone
                    </strong>{" "}
                    → bấm Deploy → copy URL <code>.../exec</code> dán vào ô trên.
                  </li>
                </ol>
                <div className="relative">
                  <button
                    type="button"
                    onClick={handleCopyScript}
                    className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-[11px] font-medium text-foreground shadow-xs hover:bg-accent"
                  >
                    <Copy className="h-3 w-3" />
                    <span>Copy code</span>
                  </button>
                  <pre className="max-h-52 overflow-auto rounded-lg border border-border bg-card p-3 font-mono text-[11px] leading-relaxed text-foreground">
                    {APPS_SCRIPT_SNIPPET}
                  </pre>
                </div>
              </div>
            )}
          </form>

          {/* 2. Upload File (.xlsx / .csv) */}
          <div className="rounded-xl border border-dashed border-border bg-background p-4">
            <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <FileSpreadsheet className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    Upload file Excel (.xlsx) hoặc CSV (.csv)
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Cột: STT, Từ vựng, Level, Từ loại, Phát âm (US), Tiếng âm
                    (VN), Nghĩa, Hoàn cảnh, Đồng/Trái nghĩa, Ví dụ, status
                  </p>
                </div>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                disabled={isParsingFile}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-border bg-card px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent disabled:opacity-60"
              >
                {isParsingFile ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="h-4 w-4" />
                )}
                <span>Chọn file</span>
              </button>
            </div>
          </div>

          {/* 3. Sample Data + Export + Clear */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={async () => {
                await onLoadSampleData();
                onClose();
              }}
              className="flex items-center justify-center gap-2 rounded-xl border border-primary/40 bg-primary/10 px-4 py-2.5 text-sm font-semibold text-primary transition-colors hover:bg-primary/15"
            >
              <Sparkles className="h-4 w-4" />
              <span>Dùng dữ liệu mẫu (12 từ A1–B2)</span>
            </button>

            <div className="flex gap-2">
              <button
                type="button"
                disabled={words.length === 0}
                onClick={() => {
                  exportVocabToXlsx(words);
                  toast.success(
                    "Đã xuất file Excel (.xlsx) kèm status mới nhất.",
                  );
                }}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-accent disabled:opacity-50"
              >
                <Download className="h-4 w-4" />
                <span>Xuất .xlsx</span>
              </button>
              <button
                type="button"
                disabled={words.length === 0}
                onClick={() => {
                  exportVocabToCsv(words);
                  toast.success("Đã xuất file CSV (.csv) kèm status mới nhất.");
                }}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-accent disabled:opacity-50"
              >
                <Download className="h-4 w-4" />
                <span>Xuất .csv</span>
              </button>
            </div>
          </div>

          {/* Danger Zone: Clear All */}
          {words.length > 0 && (
            <div className="flex items-center justify-between border-t border-border pt-4">
              <span className="text-xs text-muted-foreground">
                Xóa toàn bộ từ vựng đã lưu trên trình duyệt này
              </span>
              {confirmClear ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted"
                  >
                    Hủy
                  </button>
                  <button
                    type="button"
                    onClick={handleClear}
                    className="rounded-lg bg-destructive px-3 py-1.5 text-xs font-semibold text-destructive-foreground hover:opacity-90"
                  >
                    Xác nhận xóa
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-destructive transition-colors hover:bg-destructive/10"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Xóa tất cả</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
