"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { DataManagerModal } from "./components/DataManagerModal";
import { DeckSetup } from "./components/DeckSetup";
import { QuizSession } from "./components/QuizSession";
import { AppTab, VocabHeader } from "./components/VocabHeader";
import { WordBankTable } from "./components/WordBankTable";
import { createSampleVocabData, DEFAULT_GOOGLE_SHEET_URL } from "./constants";
import {
  FilterConfig,
  ImportSummary,
  StatusFilterValue,
  VocabItem,
  VocabStatus,
} from "./types";
import {
  clearAllWordsInDB,
  getAllWords,
  loadAppSettings,
  saveAllWords,
  saveAppSettings,
  updateWordStatusInDB,
  upsertWords,
} from "./utils/db";
import { mergeVocabLists, parseCsvText } from "./utils/spreadsheet";

function extractGidFromSheetUrl(url: string): string {
  if (!url) return "";
  try {
    const parsed = new URL(url.trim());
    const fromQuery = parsed.searchParams.get("gid");
    if (fromQuery) return fromQuery;
    const hashMatch = parsed.hash.match(/gid=(\d+)/);
    return hashMatch ? hashMatch[1] : "";
  } catch {
    return "";
  }
}

function shuffleArray<T>(list: T[]): T[] {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function VocabularyApp() {
  const [words, setWords] = useState<VocabItem[]>([]);
  const [isHydrating, setIsHydrating] = useState(true);
  const [activeTab, setActiveTab] = useState<AppTab>("setup");
  const [isDataModalOpen, setIsDataModalOpen] = useState(false);
  const [isQuickImporting, setIsQuickImporting] = useState(false);

  const [autoPlayAudio, setAutoPlayAudio] = useState(true);
  const [lastSheetUrl, setLastSheetUrl] = useState("");
  const [sheetWebhookUrl, setSheetWebhookUrl] = useState("");
  const wordsRef = useRef<VocabItem[]>(words);
  wordsRef.current = words;

  const [filter, setFilter] = useState<FilterConfig>({
    levels: [],
    statuses: [],
    partsOfSpeech: [],
    startStt: null,
    shuffle: true,
    limit: 10,
    mode: "vi-to-en",
  });

  const [activeDeck, setActiveDeck] = useState<VocabItem[] | null>(null);
  const [sessionKey, setSessionKey] = useState(0);

  // Hydrate words from IndexedDB & settings from localStorage
  useEffect(() => {
    let active = true;
    const settings = loadAppSettings();
    setAutoPlayAudio(settings.autoPlayAudio);
    setLastSheetUrl(settings.lastSheetUrl);
    setSheetWebhookUrl(settings.sheetWebhookUrl);

    getAllWords()
      .then((stored) => {
        if (active) {
          setWords(stored);
        }
      })
      .finally(() => {
        if (active) {
          setIsHydrating(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const handleToggleAutoPlay = useCallback(() => {
    setAutoPlayAudio((prev) => {
      const next = !prev;
      saveAppSettings({ autoPlayAudio: next });
      return next;
    });
  }, []);

  const handleSaveSheetUrl = useCallback((url: string) => {
    setLastSheetUrl(url);
    saveAppSettings({ lastSheetUrl: url });
  }, []);

  const handleSaveSheetWebhookUrl = useCallback((url: string) => {
    const trimmed = url.trim();
    setSheetWebhookUrl(trimmed);
    saveAppSettings({ sheetWebhookUrl: trimmed });
  }, []);

  const handleImportWords = useCallback(
    async (
      incoming: VocabItem[],
      mode: "merge" | "replace",
    ): Promise<ImportSummary> => {
      const { items, summary } = mergeVocabLists(words, incoming, mode);
      if (mode === "replace") {
        await saveAllWords(items);
      } else {
        const addedItems = incoming.filter(
          (inc) => !words.some((w) => w.id === inc.id),
        );
        if (addedItems.length > 0) {
          await upsertWords(addedItems);
        }
      }
      setWords(items);
      return summary;
    },
    [words],
  );

  const handleLoadSampleData = useCallback(async () => {
    const sample = createSampleVocabData();
    const { items, summary } = mergeVocabLists(words, sample, "merge");
    await upsertWords(items);
    setWords(items);
    toast.success(
      `Đã nạp ${summary.added} từ vựng mẫu (A1–B2)${
        summary.skippedDuplicates > 0
          ? `, bỏ qua ${summary.skippedDuplicates} từ đã có`
          : ""
      }.`,
    );
  }, [words]);

  const handleQuickImportSheet = useCallback(async () => {
    setIsQuickImporting(true);
    try {
      const res = await fetch(
        `/api/sheets?url=${encodeURIComponent(DEFAULT_GOOGLE_SHEET_URL)}`,
      );
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(data?.error ?? `Lỗi tải Sheet (HTTP ${res.status})`);
      }
      const csvText = await res.text();
      const parsed = parseCsvText(csvText);
      if (parsed.length === 0) {
        toast.error("Không tìm thấy từ vựng hợp lệ trong sheet-3.");
        return;
      }
      handleSaveSheetUrl(DEFAULT_GOOGLE_SHEET_URL);
      const summary = await handleImportWords(parsed, "merge");
      toast.success(
        `Đã nạp ${summary.added} từ vựng từ Google Sheet (sheet-3)!`,
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Không thể tải Google Sheet.",
      );
    } finally {
      setIsQuickImporting(false);
    }
  }, [handleImportWords, handleSaveSheetUrl]);

  const handleClearAll = useCallback(async () => {
    await clearAllWordsInDB();
    setWords([]);
    setActiveDeck(null);
  }, []);

  const handleUpdateWordStatus = useCallback(
    async (id: string, status: VocabStatus) => {
      const target = wordsRef.current.find((w) => w.id === id);
      const updated = await updateWordStatusInDB(id, status);
      const nextWords = wordsRef.current.map((w) =>
        w.id === id
          ? (updated ?? { ...w, status, updatedAt: Date.now() })
          : w,
      );
      wordsRef.current = nextWords;
      setWords(nextWords);
      setActiveDeck((prev) =>
        prev
          ? prev.map((w) =>
              w.id === id
                ? (updated ?? { ...w, status, updatedAt: Date.now() })
                : w,
            )
          : null,
      );

      if (sheetWebhookUrl && target) {
        try {
          const gid = extractGidFromSheetUrl(
            lastSheetUrl || DEFAULT_GOOGLE_SHEET_URL,
          );
          const res = await fetch("/api/sheets", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              webhookUrl: sheetWebhookUrl,
              word: target.word,
              meaning: target.meaning,
              status,
              gid,
            }),
          });
          const data = (await res.json().catch(() => null)) as {
            ok?: boolean;
            error?: string;
            row?: number;
          } | null;
          if (!res.ok || !data?.ok) {
            toast.error(
              `Chưa cập nhật được lên Google Sheet: ${data?.error ?? `HTTP ${res.status}`}`,
            );
          } else {
            toast.success(
              `Đã cập nhật "${target.word}" → ${status || "Chưa học"} trên Sheet (dòng ${data.row ?? "?"}).`,
            );
          }
        } catch (err) {
          toast.error(
            `Lỗi kết nối Google Sheet: ${err instanceof Error ? err.message : "Không rõ lỗi"}`,
          );
        }
      }
    },
    [sheetWebhookUrl, lastSheetUrl],
  );

  // Base filtered words (without startStt) sorted by STT ascending
  const baseFilteredWords = useMemo(() => {
    return words
      .filter((w) => {
        if (filter.levels.length > 0 && !filter.levels.includes(w.level)) {
          return false;
        }
        if (filter.statuses.length > 0) {
          const mappedStatus: StatusFilterValue =
            w.status === "" ? "UNSET" : w.status;
          if (!filter.statuses.includes(mappedStatus)) {
            return false;
          }
        }
        if (
          filter.partsOfSpeech.length > 0 &&
          !filter.partsOfSpeech.includes(w.partOfSpeech.trim())
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => a.stt - b.stt);
  }, [words, filter.levels, filter.statuses, filter.partsOfSpeech]);

  // Compute filtered words according to DeckSetup filters (including startStt)
  const filteredWords = useMemo(() => {
    if (filter.startStt === null) return baseFilteredWords;
    return baseFilteredWords.filter((w) => w.stt >= filter.startStt!);
  }, [baseFilteredWords, filter.startStt]);

  const handleStartQuiz = useCallback(() => {
    if (filteredWords.length === 0) return;
    // Slice in STT order first so startStt + limit selects the exact STT batch,
    // then shuffle within that batch if Shuffle is enabled.
    const batch =
      filter.limit > 0
        ? filteredWords.slice(0, filter.limit)
        : [...filteredWords];
    const ordered = filter.shuffle ? shuffleArray(batch) : batch;
    setActiveDeck(ordered);
    setSessionKey((k) => k + 1);
  }, [filteredWords, filter.shuffle, filter.limit]);

  const nextBatchWords = useMemo(() => {
    if (!activeDeck || activeDeck.length === 0) return [];
    const maxStt = Math.max(...activeDeck.map((w) => w.stt));
    const batchSize = filter.limit > 0 ? filter.limit : 10;
    return baseFilteredWords
      .filter((w) => w.stt > maxStt)
      .slice(0, batchSize);
  }, [activeDeck, baseFilteredWords, filter.limit]);

  const handleStartNextBatch = useCallback(() => {
    if (nextBatchWords.length === 0) return;
    const ordered = filter.shuffle
      ? shuffleArray(nextBatchWords)
      : [...nextBatchWords];
    setFilter((prev) =>
      prev.startStt !== null ? { ...prev, startStt: nextBatchWords[0].stt } : prev,
    );
    setActiveDeck(ordered);
    setSessionKey((k) => k + 1);
  }, [nextBatchWords, filter.shuffle]);

  const handleRetryDeck = useCallback((retryWords: VocabItem[]) => {
    setActiveDeck(shuffleArray(retryWords));
    setSessionKey((k) => k + 1);
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <VocabHeader
        activeTab={activeTab}
        onTabChange={setActiveTab}
        wordCount={words.length}
        autoPlayAudio={autoPlayAudio}
        onToggleAutoPlay={handleToggleAutoPlay}
        onOpenDataManager={() => setIsDataModalOpen(true)}
        isQuizActive={activeDeck !== null}
      />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {isHydrating ? (
          <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-muted-foreground">
            <Loader2 className="h-7 w-7 animate-spin text-primary" />
            <p className="text-sm">Đang tải kho từ vựng từ IndexedDB...</p>
          </div>
        ) : activeDeck ? (
          <QuizSession
            key={sessionKey}
            deck={activeDeck}
            nextBatchWords={nextBatchWords}
            mode={filter.mode}
            autoPlayAudio={autoPlayAudio}
            onToggleAutoPlay={handleToggleAutoPlay}
            onUpdateWordStatus={handleUpdateWordStatus}
            onExit={() => setActiveDeck(null)}
            onRetryDeck={handleRetryDeck}
            onStartNextBatch={handleStartNextBatch}
          />
        ) : activeTab === "setup" ? (
          <DeckSetup
            words={words}
            filter={filter}
            onFilterChange={setFilter}
            filteredWords={filteredWords}
            onStartQuiz={handleStartQuiz}
            onOpenDataManager={() => setIsDataModalOpen(true)}
            onLoadSampleData={handleLoadSampleData}
            onQuickImportSheet={handleQuickImportSheet}
            isQuickImporting={isQuickImporting}
          />
        ) : (
          <WordBankTable
            words={words}
            onUpdateStatus={handleUpdateWordStatus}
            onOpenDataManager={() => setIsDataModalOpen(true)}
          />
        )}
      </main>

      <DataManagerModal
        isOpen={isDataModalOpen}
        onClose={() => setIsDataModalOpen(false)}
        words={words}
        lastSheetUrl={lastSheetUrl}
        sheetWebhookUrl={sheetWebhookUrl}
        onSaveSheetWebhookUrl={handleSaveSheetWebhookUrl}
        onImportWords={handleImportWords}
        onSaveSheetUrl={handleSaveSheetUrl}
        onLoadSampleData={handleLoadSampleData}
        onClearAll={handleClearAll}
      />
    </div>
  );
}

export default VocabularyApp;
