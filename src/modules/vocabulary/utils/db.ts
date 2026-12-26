import { VocabItem, VocabStatus } from "../types";

const DB_NAME = "vocab-master-db";
const DB_VERSION = 1;
const STORE_WORDS = "words";
const LS_FALLBACK_KEY = "vocab-master-words-v1";
const LS_SETTINGS_KEY = "vocab-master-settings-v1";

export interface AppSettings {
  autoPlayAudio: boolean;
  lastSheetUrl: string;
  sheetWebhookUrl: string;
}

const DEFAULT_SETTINGS: AppSettings = {
  autoPlayAudio: true,
  lastSheetUrl: "",
  sheetWebhookUrl: "",
};

function isIndexedDBAvailable(): boolean {
  return typeof window !== "undefined" && "indexedDB" in window;
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_WORDS)) {
        const store = db.createObjectStore(STORE_WORDS, { keyPath: "id" });
        store.createIndex("level", "level", { unique: false });
        store.createIndex("status", "status", { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("Failed to open IndexedDB"));
  });
}

function readLocalFallback(): VocabItem[] {
  try {
    const raw = window.localStorage.getItem(LS_FALLBACK_KEY);
    return raw ? (JSON.parse(raw) as VocabItem[]) : [];
  } catch {
    return [];
  }
}

function writeLocalFallback(items: VocabItem[]): void {
  try {
    window.localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(items));
  } catch {
    // Ignore quota errors in fallback mode
  }
}

function normalizeAndSortWords(raw: VocabItem[]): VocabItem[] {
  const sorted = [...raw].sort((a, b) => {
    const sa = typeof a.stt === "number" && a.stt > 0 ? a.stt : Number.MAX_SAFE_INTEGER;
    const sb = typeof b.stt === "number" && b.stt > 0 ? b.stt : Number.MAX_SAFE_INTEGER;
    if (sa !== sb) return sa - sb;
    return a.word.localeCompare(b.word);
  });
  return sorted.map((w, idx) => ({
    ...w,
    stt: typeof w.stt === "number" && w.stt > 0 ? w.stt : idx + 1,
  }));
}

export async function getAllWords(): Promise<VocabItem[]> {
  if (!isIndexedDBAvailable()) {
    return normalizeAndSortWords(readLocalFallback());
  }
  try {
    const db = await openDB();
    const list = await new Promise<VocabItem[]>((resolve, reject) => {
      const tx = db.transaction(STORE_WORDS, "readonly");
      const store = tx.objectStore(STORE_WORDS);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as VocabItem[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    return normalizeAndSortWords(list);
  } catch {
    return normalizeAndSortWords(readLocalFallback());
  }
}

export async function saveAllWords(items: VocabItem[]): Promise<void> {
  if (!isIndexedDBAvailable()) {
    writeLocalFallback(items);
    return;
  }
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_WORDS, "readwrite");
      const store = tx.objectStore(STORE_WORDS);
      store.clear();
      for (const item of items) {
        store.put(item);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    writeLocalFallback(items);
  }
}

export async function upsertWords(items: VocabItem[]): Promise<void> {
  if (!isIndexedDBAvailable()) {
    const existing = readLocalFallback();
    const map = new Map(existing.map((w) => [w.id, w]));
    for (const item of items) {
      map.set(item.id, item);
    }
    writeLocalFallback(Array.from(map.values()));
    return;
  }
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_WORDS, "readwrite");
      const store = tx.objectStore(STORE_WORDS);
      for (const item of items) {
        store.put(item);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    const existing = readLocalFallback();
    const map = new Map(existing.map((w) => [w.id, w]));
    for (const item of items) {
      map.set(item.id, item);
    }
    writeLocalFallback(Array.from(map.values()));
  }
}

export async function updateWordStatusInDB(
  id: string,
  status: VocabStatus,
): Promise<VocabItem | null> {
  if (!isIndexedDBAvailable()) {
    const list = readLocalFallback();
    const idx = list.findIndex((w) => w.id === id);
    if (idx === -1) return null;
    const updated = { ...list[idx], status, updatedAt: Date.now() };
    list[idx] = updated;
    writeLocalFallback(list);
    return updated;
  }
  try {
    const db = await openDB();
    return await new Promise<VocabItem | null>((resolve, reject) => {
      const tx = db.transaction(STORE_WORDS, "readwrite");
      const store = tx.objectStore(STORE_WORDS);
      const getReq = store.get(id);
      getReq.onsuccess = () => {
        const current = getReq.result as VocabItem | undefined;
        if (!current) {
          resolve(null);
          return;
        }
        const updated: VocabItem = {
          ...current,
          status,
          updatedAt: Date.now(),
        };
        store.put(updated);
        tx.oncomplete = () => resolve(updated);
      };
      getReq.onerror = () => reject(getReq.error);
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    return null;
  }
}

export async function clearAllWordsInDB(): Promise<void> {
  if (!isIndexedDBAvailable()) {
    window.localStorage.removeItem(LS_FALLBACK_KEY);
    return;
  }
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_WORDS, "readwrite");
      tx.objectStore(STORE_WORDS).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    window.localStorage.removeItem(LS_FALLBACK_KEY);
  }
}

export function loadAppSettings(): AppSettings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(LS_SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return {
      ...DEFAULT_SETTINGS,
      ...(JSON.parse(raw) as Partial<AppSettings>),
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveAppSettings(partial: Partial<AppSettings>): AppSettings {
  const next = { ...loadAppSettings(), ...partial };
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(LS_SETTINGS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage error
    }
  }
  return next;
}
