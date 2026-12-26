"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowRight,
  BookMarked,
  CheckCircle2,
  Clock,
  MessageSquareQuote,
  Repeat2,
  Sparkles,
  Volume2,
  VolumeX,
  XCircle,
} from "lucide-react";
import { VocabItem, VocabStatus } from "../types";
import { speakEnglish } from "../utils/speech";

interface FeedbackCardProps {
  item: VocabItem;
  guessesUsed: number;
  wrongAttempts: number;
  revealedAnswer: boolean;
  userAnswer?: string;
  autoPlayAudio: boolean;
  onToggleAutoPlay: () => void;
  onUpdateStatus: (status: VocabStatus) => Promise<void>;
  onNext: () => void;
  isLastWord: boolean;
}

export function FeedbackCard({
  item,
  guessesUsed,
  wrongAttempts,
  revealedAnswer,
  userAnswer,
  autoPlayAudio,
  onToggleAutoPlay,
  onUpdateStatus,
  onNext,
  isLastWord,
}: FeedbackCardProps) {
  const [selectedStatus, setSelectedStatus] = useState<VocabStatus>(
    item.status,
  );

  // Sync status if item changes
  useEffect(() => {
    setSelectedStatus(item.status);
  }, [item.id, item.status]);

  // Auto-play US pronunciation on completion
  useEffect(() => {
    if (autoPlayAudio) {
      speakEnglish(item.word);
    }
  }, [item.id, item.word, autoPlayAudio]);

  // Keyboard shortcuts: Enter -> Next, 1 -> Pass, 2 -> Later, 3 -> FALSE
  useEffect(() => {
    let armed = false;
    const armTimer = setTimeout(() => {
      armed = true;
    }, 180);

    const onKeyDown = (e: KeyboardEvent) => {
      if (!armed) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === "Enter") {
        e.preventDefault();
        onNext();
      } else if (e.key === "1") {
        e.preventDefault();
        setSelectedStatus("Pass");
        void onUpdateStatus("Pass");
      } else if (e.key === "2") {
        e.preventDefault();
        setSelectedStatus("Later");
        void onUpdateStatus("Later");
      } else if (e.key === "3") {
        e.preventDefault();
        setSelectedStatus("FALSE");
        void onUpdateStatus("FALSE");
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      clearTimeout(armTimer);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onNext, onUpdateStatus]);

  const handleStatusClick = async (status: VocabStatus) => {
    setSelectedStatus(status);
    await onUpdateStatus(status);
  };

  const isClean = !revealedAnswer && guessesUsed === 0;

  return (
    <div className="space-y-5">
      {/* Main Word Detail Card */}
      <div className="rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-8">
        {/* Result Status Banner */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
          <div
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
              isClean
                ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                : revealedAnswer
                  ? "bg-rose-500/15 text-rose-700 dark:text-rose-400"
                  : "bg-amber-500/15 text-amber-700 dark:text-amber-400"
            }`}
          >
            {isClean ? (
              <>
                <Sparkles className="h-3.5 w-3.5" />
                <span>Chính xác không cần gợi ý!</span>
              </>
            ) : revealedAnswer ? (
              <>
                <XCircle className="h-3.5 w-3.5" />
                <span>Đã xem đáp án</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Hoàn thành (dùng {guessesUsed} lần Guess)</span>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            {wrongAttempts > 0 && <span>Gõ sai: {wrongAttempts} lần</span>}
            <button
              type="button"
              onClick={onToggleAutoPlay}
              className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1 text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              {autoPlayAudio ? (
                <>
                  <Volume2 className="h-3.5 w-3.5 text-primary" />
                  <span>Auto-play: Bật</span>
                </>
              ) : (
                <>
                  <VolumeX className="h-3.5 w-3.5" />
                  <span>Auto-play: Tắt</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Word + Pronunciation */}
        <div className="flex flex-col items-start justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              {item.stt > 0 && (
                <span className="rounded-md border border-border bg-muted/60 px-2 py-0.5 font-mono text-xs font-semibold text-muted-foreground">
                  #{item.stt}
                </span>
              )}
              <h2 className="text-3xl font-extrabold tracking-tight text-foreground">
                {item.word}
              </h2>
              <span className="rounded-md bg-primary/15 px-2 py-0.5 text-xs font-bold text-primary">
                {item.level}
              </span>
              {item.partOfSpeech && (
                <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                  {item.partOfSpeech}
                </span>
              )}
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
              {item.ipa && (
                <span className="font-mono text-foreground">{item.ipa}</span>
              )}
              {item.vnPronunciation && (
                <span className="rounded-md bg-muted/70 px-2 py-0.5 text-xs text-muted-foreground">
                  VN:{" "}
                  <strong className="text-foreground">
                    {item.vnPronunciation}
                  </strong>
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => speakEnglish(item.word)}
            className="inline-flex items-center gap-2 rounded-xl border border-primary/30 bg-primary/10 px-4 py-2.5 text-sm font-semibold text-primary transition-colors hover:bg-primary/20"
          >
            <Volume2 className="h-4 w-4" />
            <span>Nghe lại</span>
          </button>
        </div>

        {/* Detailed Meaning & Info */}
        <div className="mt-5 space-y-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Nghĩa tiếng Việt
            </p>
            <p className="mt-1 text-lg font-bold text-foreground">
              {item.meaning || "—"}
            </p>
            {userAnswer && (
              <p className="mt-1 text-xs text-muted-foreground">
                Câu trả lời của bạn:{" "}
                <span className="font-medium text-foreground">
                  &ldquo;{userAnswer}&rdquo;
                </span>
              </p>
            )}
          </div>

          {item.context && (
            <div className="rounded-2xl border border-border bg-muted/35 p-4">
              <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <BookMarked className="h-3.5 w-3.5 text-primary" />
                <span>Hoàn cảnh sử dụng</span>
              </div>
              <p className="text-sm leading-relaxed text-foreground">
                {item.context}
              </p>
            </div>
          )}

          {item.synonymsAntonyms && (
            <div className="rounded-2xl border border-border bg-muted/35 p-4">
              <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <Repeat2 className="h-3.5 w-3.5 text-primary" />
                <span>Đồng / Trái nghĩa</span>
              </div>
              <p className="text-sm text-foreground">{item.synonymsAntonyms}</p>
            </div>
          )}

          {item.example && (
            <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4">
              <div className="mb-1 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-primary">
                  <MessageSquareQuote className="h-3.5 w-3.5" />
                  <span>Ví dụ</span>
                </div>
                <button
                  type="button"
                  onClick={() => speakEnglish(item.example)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  <span>Nghe ví dụ</span>
                </button>
              </div>
              <p className="text-sm italic leading-relaxed text-foreground">
                &ldquo;{item.example}&rdquo;
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Quick Status Update + Next Word Bar */}
      <div className="flex flex-col items-stretch justify-between gap-4 rounded-3xl border border-border bg-card p-5 shadow-sm sm:flex-row sm:items-center">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Cập nhật trạng thái (phím 1 / 2 / 3)
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleStatusClick("Pass")}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-sm font-bold transition-all ${
                selectedStatus === "Pass"
                  ? "border-emerald-600 bg-emerald-600 text-white shadow-sm"
                  : "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-400"
              }`}
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>Pass</span>
            </button>

            <button
              type="button"
              onClick={() => handleStatusClick("Later")}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-sm font-bold transition-all ${
                selectedStatus === "Later"
                  ? "border-amber-500 bg-amber-500 text-white shadow-sm"
                  : "border-amber-500/40 bg-amber-500/10 text-amber-700 hover:bg-amber-500/20 dark:text-amber-400"
              }`}
            >
              <Clock className="h-4 w-4" />
              <span>Later</span>
            </button>

            <button
              type="button"
              onClick={() => handleStatusClick("FALSE")}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-sm font-bold transition-all ${
                selectedStatus === "FALSE"
                  ? "border-rose-600 bg-rose-600 text-white shadow-sm"
                  : "border-rose-500/40 bg-rose-500/10 text-rose-700 hover:bg-rose-500/20 dark:text-rose-400"
              }`}
            >
              <XCircle className="h-4 w-4" />
              <span>FALSE</span>
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={onNext}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3.5 text-sm font-bold text-primary-foreground shadow-md transition-opacity hover:opacity-95"
        >
          <span>{isLastWord ? "Xem kết quả phiên học" : "Từ tiếp theo"}</span>
          <ArrowRight className="h-4 w-4" />
          <kbd className="hidden rounded bg-primary-foreground/20 px-1.5 py-0.5 font-mono text-[11px] sm:inline">
            Enter
          </kbd>
        </button>
      </div>
    </div>
  );
}
