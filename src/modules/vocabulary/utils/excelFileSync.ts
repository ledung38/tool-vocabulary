import { VocabItem } from "../types";
import { buildVocabCsvContent, buildVocabXlsxBuffer } from "./spreadsheet";

export interface LocalExcelFileHandle {
  readonly name: string;
  getFile: () => Promise<File>;
  createWritable: () => Promise<{
    write: (data: BlobPart | Uint8Array | string) => Promise<void>;
    close: () => Promise<void>;
  }>;
  queryPermission?: (descriptor: {
    mode: "read" | "readwrite";
  }) => Promise<"granted" | "denied" | "prompt">;
  requestPermission?: (descriptor: {
    mode: "read" | "readwrite";
  }) => Promise<"granted" | "denied" | "prompt">;
}

interface PickerWindow extends Window {
  showOpenFilePicker?: (options?: {
    multiple?: boolean;
    types?: {
      description?: string;
      accept: Record<string, string[]>;
    }[];
  }) => Promise<LocalExcelFileHandle[]>;
}

export function isLocalExcelSyncSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof (window as PickerWindow).showOpenFilePicker === "function"
  );
}

export async function pickAndLinkLocalExcelFile(): Promise<{
  file: File;
  handle: LocalExcelFileHandle;
} | null> {
  const win = window as PickerWindow;
  if (!win.showOpenFilePicker) {
    return null;
  }
  try {
    const handles = await win.showOpenFilePicker({
      multiple: false,
      types: [
        {
          description: "Excel / CSV",
          accept: {
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":
              [".xlsx"],
            "application/vnd.ms-excel": [".xls"],
            "text/csv": [".csv"],
          },
        },
      ],
    });
    const handle = handles[0];
    if (!handle) return null;
    const file = await handle.getFile();
    return { file, handle };
  } catch (err) {
    // User cancelled picker
    if (err instanceof DOMException && err.name === "AbortError") {
      return null;
    }
    throw err;
  }
}

export async function writeVocabToLinkedExcel(
  handle: LocalExcelFileHandle,
  items: VocabItem[],
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    if (handle.queryPermission && handle.requestPermission) {
      let perm = await handle.queryPermission({ mode: "readwrite" });
      if (perm !== "granted") {
        perm = await handle.requestPermission({ mode: "readwrite" });
      }
      if (perm !== "granted") {
        return {
          ok: false,
          error:
            "Trình duyệt chưa được cấp quyền ghi vào file Excel. Hãy chọn lại file.",
        };
      }
    }

    const writable = await handle.createWritable();
    const lowerName = handle.name.toLowerCase();
    if (lowerName.endsWith(".csv")) {
      const csv = buildVocabCsvContent(items);
      await writable.write(csv);
    } else {
      const buffer = buildVocabXlsxBuffer(items);
      await writable.write(buffer);
    }
    await writable.close();
    return { ok: true };
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Không thể ghi đè file Excel.";
    return {
      ok: false,
      error: `${msg} (Nếu file đang mở trong Microsoft Excel, hãy đóng Excel trước rồi thử lại.)`,
    };
  }
}
