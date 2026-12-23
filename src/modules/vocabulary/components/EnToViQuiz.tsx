"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, Eye, Volume2 } from "lucide-react";
import { VocabItem } from "../types";
import { checkVietnameseMeaning } from "../utils/matching";
import { speakEnglish } from "../utils/speech";

export interface EnToViCompletePayload {
  guessesUsed: number;
  wrongAttempts: number;
  revealedAnswer: boolean;
  userAnswer?: string;
  matchType?: "exact" | "close" | "wrong";
}

interface EnToViQuizProps {
  item: VocabItem;
  autoPlayAudio: boolean;
  onWrongAttempt: () => void;
  onComplete: (payload: EnToViCompletePayload) => void;
}

export function EnToViQuiz({
  item,
  autoPlayAudio,
  onWrongAttempt,
  onComplete,
}: EnToViQuizProps) {
  const [inputValue, setInputValue] = useState("");
  const [wrongAttempts, setWrongAttempts] = useState(0);
  const [errorMsg, setErrorMsg] = useState("");
  const [shakeKey, setShakeKey] = useState(0);

  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setInputValue("");
    setWrongAttempts(0);
    setErrorMsg("");
    inputRef.current?.focus();

    if (autoPlayAudio) {
      speakEnglish(item.word);
    }
  }, [item.id, item.word, autoPlayAudio]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputValue.trim();
    if (!trimmed) return;

    const result = checkVietnameseMeaning(trimmed, item.meaning);
    if (result.isCorrect) {
      onComplete({
        guessesUsed: 0,
        wrongAttempts,
        revealedAnswer: false,
        userAnswer: trimmed,
        matchType: result.matchType,
      });
    } else {
      setWrongAttempts((prev) => prev + 1);
      onWrongAttempt();
      setErrorMsg("Chưa khớp nghĩa tiếng Việt. Thử lại hoặc bấm Xem đáp án.");
      setShakeKey((k) => k + 1);
      inputRef.current?.focus();
    }
  };

  const handleReveal = () => {
    onComplete({
      guessesUsed: 1,
      wrongAttempts,
      revealedAnswer: true,
      userAnswer: inputValue.trim() || undefined,
      matchType: "wrong",
    });
  };

  return (
    <div className="space-y-6">
      {/* Word Prompt Card */}
      <div className="rounded-3xl border border-border bg-card p-6 text-center shadow-sm sm:p-8">
        <div className="mb-4 flex flex-wrap items-center justify-center gap-2">
          <span className="rounded-full bg-primary/15 px-3 py-1 text-xs font-bold text-primary">
            {item.level}
          </span>
          {item.partOfSpeech && (
            <span className="rounded-full border border-border bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
              {item.partOfSpeech}
            </span>
          )}
          <span className="rounded-full border border-border bg-background px-3 py-1 text-xs text-muted-foreground">
            Anh → Việt
          </span>
        </div>

        <h2 className="text-3xl font-extrabold tracking-tight text-card-foreground sm:text-4xl">
          {item.word}
        </h2>

        <div className="mt-3 flex flex-wrap items-center justify-center gap-3">
          {item.ipa && (
            <span className="font-mono text-base text-muted-foreground">
              {item.ipa}
            </span>
          )}

          <button
            type="button"
            onClick={() => speakEnglish(item.word)}
            className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3.5 py-1.5 text-xs font-semibold text-primary transition-colors hover:bg-primary/20"
          >
            <Volume2 className="h-4 w-4" />
            <span>Nghe phát âm (US)</span>
          </button>
        </div>
      </div>

      {/* Vietnamese Meaning Input Card */}
      <form
        onSubmit={handleSubmit}
        className="rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-8"
      >
        <label
          htmlFor="vi-meaning-input"
          className="mb-2 block text-sm font-semibold text-foreground"
        >
          Nhập nghĩa tiếng Việt (nhấn Enter để kiểm tra)
        </label>

        <div key={shakeKey} className={errorMsg ? "animate-shake" : undefined}>
          <input
            ref={inputRef}
            id="vi-meaning-input"
            type="text"
            value={inputValue}
            onChange={(e) => {
              setInputValue(e.target.value);
              if (errorMsg) setErrorMsg("");
            }}
            onKeyDown={(e) => {
              // Respect Vietnamese IME composition (Telex/VNI)
              if (e.nativeEvent.isComposing) return;
            }}
            placeholder="Ví dụ: đáng tin cậy..."
            autoComplete="off"
            className={`w-full rounded-2xl border-2 bg-background px-4 py-3.5 text-base text-foreground outline-none transition-colors ${
              errorMsg
                ? "border-rose-500 focus:border-rose-500"
                : "border-border focus:border-primary"
            }`}
          />
        </div>

        {errorMsg && (
          <p className="mt-2 text-xs font-medium text-rose-600 dark:text-rose-400">
            {errorMsg}
          </p>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleReveal}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-4 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <Eye className="h-4 w-4" />
            <span>Guess / Xem đáp án</span>
          </button>

          <button
            type="submit"
            disabled={!inputValue.trim()}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-2.5 text-sm font-bold text-primary-foreground shadow-sm transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            <Check className="h-4 w-4" />
            <span>Kiểm tra</span>
          </button>
        </div>
      </form>
    </div>
  );
}
