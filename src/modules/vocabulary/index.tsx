"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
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

  const [filter, setFilter] = useState<FilterConfig>({
    levels: [],
    statuses: [],
    partsOfSpeech: [],
    shuffle: true,
    limit: 20,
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
      const updated = await updateWordStatusInDB(id, status);
      setWords((prev) =>
        prev.map((w) =>
          w.id === id
            ? (updated ?? { ...w, status, updatedAt: Date.now() })
            : w,
        ),
      );
      setActiveDeck((prev) =>
        prev
          ? prev.map((w) =>
              w.id === id
                ? (updated ?? { ...w, status, updatedAt: Date.now() })
                : w,
            )
          : null,
      );
    },
    [],
  );

  // Compute filtered words according to DeckSetup filters
  const filteredWords = useMemo(() => {
    return words.filter((w) => {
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
    });
  }, [words, filter.levels, filter.statuses, filter.partsOfSpeech]);

  const handleStartQuiz = useCallback(() => {
    if (filteredWords.length === 0) return;
    const ordered = filter.shuffle
      ? shuffleArray(filteredWords)
      : [...filteredWords];
    const sliced = filter.limit > 0 ? ordered.slice(0, filter.limit) : ordered;
    setActiveDeck(sliced);
    setSessionKey((k) => k + 1);
  }, [filteredWords, filter.shuffle, filter.limit]);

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
            mode={filter.mode}
            autoPlayAudio={autoPlayAudio}
            onToggleAutoPlay={handleToggleAutoPlay}
            onUpdateWordStatus={handleUpdateWordStatus}
            onExit={() => setActiveDeck(null)}
            onRetryDeck={handleRetryDeck}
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
        onImportWords={handleImportWords}
        onSaveSheetUrl={handleSaveSheetUrl}
        onLoadSampleData={handleLoadSampleData}
        onClearAll={handleClearAll}
      />
    </div>
  );
}

export default VocabularyApp;
