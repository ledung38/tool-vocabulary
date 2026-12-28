"use client";

import React, { useCallback, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import {
  QuizMode,
  SessionStats,
  VocabItem,
  VocabStatus,
  WordAttemptResult,
} from "../types";
import { stopSpeaking } from "../utils/speech";
import { EnToViCompletePayload, EnToViQuiz } from "./EnToViQuiz";
import { FeedbackCard } from "./FeedbackCard";
import { HangmanCompletePayload, HangmanQuiz } from "./HangmanQuiz";

interface QuizSessionProps {
  deck: VocabItem[];
  nextBatchWords: VocabItem[];
  mode: QuizMode;
  autoPlayAudio: boolean;
  onToggleAutoPlay: () => void;
  onUpdateWordStatus: (id: string, status: VocabStatus) => Promise<void>;
  onExit: () => void;
  onRetryDeck: (words: VocabItem[]) => void;
  onStartNextBatch: () => void;
}

interface ActiveCompletion {
  guessesUsed: number;
  wrongAttempts: number;
  revealedAnswer: boolean;
  userAnswer?: string;
}

export function QuizSession({
  deck,
  nextBatchWords,
  mode,
  autoPlayAudio,
  onToggleAutoPlay,
  onUpdateWordStatus,
  onExit,
  onRetryDeck,
  onStartNextBatch,
}: QuizSessionProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [completion, setCompletion] = useState<ActiveCompletion | null>(null);
  const [stats, setStats] = useState<SessionStats>({
    totalWords: deck.length,
    completedWords: 0,
    cleanCorrectCount: 0,
    totalWrongAttempts: 0,
    totalGuessesUsed: 0,
    results: [],
  });
  const [isFinished, setIsFinished] = useState(false);

  const currentItem = deck[currentIndex];

  const handleWrongAttempt = useCallback(() => {
    setStats((prev) => ({
      ...prev,
      totalWrongAttempts: prev.totalWrongAttempts + 1,
    }));
  }, []);

  const handleWordComplete = useCallback(
    (payload: HangmanCompletePayload | EnToViCompletePayload) => {
      const cleanCorrect = !payload.revealedAnswer && payload.guessesUsed === 0;
      const result: WordAttemptResult = {
        wordId: currentItem.id,
        word: currentItem.word,
        guessesUsed: payload.guessesUsed,
        wrongAttempts: payload.wrongAttempts,
        revealedAnswer: payload.revealedAnswer,
        cleanCorrect,
        assignedStatus: currentItem.status,
      };

      setStats((prev) => ({
        ...prev,
        completedWords: prev.completedWords + 1,
        cleanCorrectCount: prev.cleanCorrectCount + (cleanCorrect ? 1 : 0),
        totalGuessesUsed: prev.totalGuessesUsed + payload.guessesUsed,
        results: [...prev.results, result],
      }));

      setCompletion({
        guessesUsed: payload.guessesUsed,
        wrongAttempts: payload.wrongAttempts,
        revealedAnswer: payload.revealedAnswer,
        userAnswer: "userAnswer" in payload ? payload.userAnswer : undefined,
      });
    },
    [currentItem],
  );

  const handleStatusUpdate = useCallback(
    async (status: VocabStatus) => {
      if (!currentItem) return;
      await onUpdateWordStatus(currentItem.id, status);
      setStats((prev) => ({
        ...prev,
        results: prev.results.map((r) =>
          r.wordId === currentItem.id ? { ...r, assignedStatus: status } : r,
        ),
      }));
    },
    [currentItem, onUpdateWordStatus],
  );

  const handleNextWord = useCallback(() => {
    stopSpeaking();
    if (currentIndex + 1 >= deck.length) {
      setIsFinished(true);
      setCompletion(null);
    } else {
      setCurrentIndex((idx) => idx + 1);
      setCompletion(null);
    }
  }, [currentIndex, deck.length]);

  const handleExit = () => {
    stopSpeaking();
    onExit();
  };

  // Session Finished Summary Screen
  if (isFinished) {
    const accuracy =
      stats.totalWords > 0
        ? Math.round((stats.cleanCorrectCount / stats.totalWords) * 100)
        : 0;

    const retryCandidates = deck.filter((item) => {
      const res = stats.results.find((r) => r.wordId === item.id);
      if (!res) return false;
      return (
        !res.cleanCorrect ||
        res.assignedStatus === "FALSE" ||
        res.assignedStatus === "Later"
      );
    });

    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="rounded-3xl border border-border bg-card p-8 text-center shadow-sm">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/15 text-primary">
            <Award className="h-7 w-7" />
          </div>
          <h2 className="text-2xl font-bold text-foreground">
            Hoàn thành phiên học!
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Bạn đã ôn tập xong {stats.totalWords} từ vựng.
          </p>

          <div className="mt-6 grid grid-cols-3 gap-3">
            <div className="rounded-2xl border border-border bg-background p-4">
              <p className="text-xs text-muted-foreground">Đúng không Guess</p>
              <p className="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                {stats.cleanCorrectCount}/{stats.totalWords}
              </p>
              <p className="text-[11px] text-muted-foreground">{accuracy}%</p>
            </div>
            <div className="rounded-2xl border border-border bg-background p-4">
              <p className="text-xs text-muted-foreground">Số lần Guess</p>
              <p className="mt-1 text-2xl font-bold text-amber-600 dark:text-amber-400">
                {stats.totalGuessesUsed}
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-background p-4">
              <p className="text-xs text-muted-foreground">Số lần gõ sai</p>
              <p className="mt-1 text-2xl font-bold text-rose-600 dark:text-rose-400">
                {stats.totalWrongAttempts}
              </p>
            </div>
          </div>

          <div className="mt-7 flex flex-col flex-wrap justify-center gap-3 sm:flex-row">
            {nextBatchWords.length > 0 && (
              <button
                type="button"
                onClick={onStartNextBatch}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition-opacity hover:opacity-90"
              >
                <span>
                  Học tiếp {nextBatchWords.length} từ mới kế tiếp (STT{" "}
                  {nextBatchWords[0].stt}
                  {nextBatchWords.length > 1
                    ? `–${nextBatchWords[nextBatchWords.length - 1].stt}`
                    : ""}
                  )
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
            {retryCandidates.length > 0 &&
              retryCandidates.length < deck.length && (
                <button
                  type="button"
                  onClick={() => onRetryDeck(retryCandidates)}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground shadow-sm hover:opacity-90"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Ôn lại {retryCandidates.length} từ cần củng cố</span>
                </button>
              )}
            <button
              type="button"
              onClick={() => onRetryDeck(deck)}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-primary/40 bg-primary/10 px-5 py-3 text-sm font-bold text-primary transition-colors hover:bg-primary/15"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Ôn lại toàn bộ {deck.length} từ vừa học</span>
            </button>
            <button
              type="button"
              onClick={handleExit}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-background px-5 py-3 text-sm font-semibold text-foreground hover:bg-muted"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Quay lại thiết lập</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const progressPercent = Math.round(
    ((currentIndex + (completion ? 1 : 0)) / deck.length) * 100,
  );

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {/* Top Session Progress Bar & Live Stats */}
      <div className="rounded-2xl border border-border bg-card p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleExit}
            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Thoát phiên</span>
          </button>

          <div className="flex flex-wrap items-center gap-3 text-xs font-medium">
            <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
              <Sparkles className="h-3.5 w-3.5" />
              Đúng sạch: <strong>{stats.cleanCorrectCount}</strong>
            </span>
            <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400">
              <AlertCircle className="h-3.5 w-3.5" />
              Gõ sai: <strong>{stats.totalWrongAttempts}</strong>
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2.5 py-0.5 font-bold text-primary">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {currentIndex + 1}/{deck.length} từ
            </span>
          </div>
        </div>

        {/* Progress Track */}
        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* Active Quiz or Feedback Card */}
      {completion ? (
        <FeedbackCard
          item={currentItem}
          guessesUsed={completion.guessesUsed}
          wrongAttempts={completion.wrongAttempts}
          revealedAnswer={completion.revealedAnswer}
          userAnswer={completion.userAnswer}
          autoPlayAudio={autoPlayAudio}
          onToggleAutoPlay={onToggleAutoPlay}
          onUpdateStatus={handleStatusUpdate}
          onNext={handleNextWord}
          isLastWord={currentIndex + 1 >= deck.length}
        />
      ) : mode === "vi-to-en" ? (
        <HangmanQuiz
          key={currentItem.id}
          item={currentItem}
          onWrongAttempt={handleWrongAttempt}
          onComplete={handleWordComplete}
        />
      ) : (
        <EnToViQuiz
          key={currentItem.id}
          item={currentItem}
          autoPlayAudio={autoPlayAudio}
          onWrongAttempt={handleWrongAttempt}
          onComplete={handleWordComplete}
        />
      )}
    </div>
  );
}
