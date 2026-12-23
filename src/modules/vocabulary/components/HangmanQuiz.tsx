"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Eye, HelpCircle, Keyboard, Lightbulb } from "lucide-react";
import { VocabItem } from "../types";
import {
  buildHangmanSlots,
  findNextInputIndex,
  groupSlotsByWord,
  isTypeableChar,
} from "../utils/matching";

export interface HangmanCompletePayload {
  guessesUsed: number;
  wrongAttempts: number;
  revealedAnswer: boolean;
}

interface HangmanQuizProps {
  item: VocabItem;
  onWrongAttempt: () => void;
  onComplete: (payload: HangmanCompletePayload) => void;
}

export function HangmanQuiz({
  item,
  onWrongAttempt,
  onComplete,
}: HangmanQuizProps) {
  const slots = useMemo(() => buildHangmanSlots(item.word), [item.word]);
  const wordGroups = useMemo(() => groupSlotsByWord(slots), [slots]);
  const firstInputIdx = useMemo(() => findNextInputIndex(slots, 0), [slots]);

  const [cursorIndex, setCursorIndex] = useState<number>(firstInputIdx);
  const [filledMap, setFilledMap] = useState<Record<number, string>>({});
  const [guessedIndices, setGuessedIndices] = useState<Set<number>>(new Set());
  const [guessesUsed, setGuessesUsed] = useState(0);
  const [wrongAttempts, setWrongAttempts] = useState(0);
  const [showContext, setShowContext] = useState(false);
  const [errorShakeKey, setErrorShakeKey] = useState(0);
  const [isErrorFlashing, setIsErrorFlashing] = useState(false);

  const mobileInputRef = useRef<HTMLInputElement | null>(null);
  const errorTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const completedRef = useRef(false);

  // Reset state whenever word changes
  useEffect(() => {
    setCursorIndex(firstInputIdx);
    setFilledMap({});
    setGuessedIndices(new Set());
    setGuessesUsed(0);
    setWrongAttempts(0);
    setShowContext(false);
    setIsErrorFlashing(false);
    completedRef.current = false;

    if (firstInputIdx === -1) {
      completedRef.current = true;
      onComplete({ guessesUsed: 0, wrongAttempts: 0, revealedAnswer: false });
    }
  }, [item.id, firstInputIdx, onComplete]);

  useEffect(() => {
    return () => {
      if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
    };
  }, []);

  const triggerWrongChar = useCallback(() => {
    setWrongAttempts((prev) => prev + 1);
    onWrongAttempt();
    setErrorShakeKey((k) => k + 1);
    setIsErrorFlashing(true);
    if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
    errorTimerRef.current = setTimeout(() => {
      setIsErrorFlashing(false);
    }, 380);
  }, [onWrongAttempt]);

  const handleCharacterInput = useCallback(
    (rawChar: string) => {
      if (completedRef.current || cursorIndex === -1) return;
      if (!isTypeableChar(rawChar)) return;

      const targetSlot = slots[cursorIndex];
      if (!targetSlot) return;

      if (rawChar.toLowerCase() === targetSlot.char.toLowerCase()) {
        setIsErrorFlashing(false);
        const nextFilled = { ...filledMap, [cursorIndex]: targetSlot.char };
        setFilledMap(nextFilled);

        const nextIdx = findNextInputIndex(slots, cursorIndex + 1);
        if (nextIdx === -1) {
          completedRef.current = true;
          setCursorIndex(-1);
          onComplete({
            guessesUsed,
            wrongAttempts,
            revealedAnswer: false,
          });
        } else {
          setCursorIndex(nextIdx);
        }
      } else {
        triggerWrongChar();
      }
    },
    [
      cursorIndex,
      slots,
      filledMap,
      guessesUsed,
      wrongAttempts,
      onComplete,
      triggerWrongChar,
    ],
  );

  const handleGuessLetter = useCallback(() => {
    if (completedRef.current || cursorIndex === -1) return;
    const targetSlot = slots[cursorIndex];
    if (!targetSlot) return;

    setIsErrorFlashing(false);
    const nextGuesses = guessesUsed + 1;
    setGuessesUsed(nextGuesses);
    setFilledMap((prev) => ({ ...prev, [cursorIndex]: targetSlot.char }));
    setGuessedIndices((prev) => {
      const next = new Set(prev);
      next.add(cursorIndex);
      return next;
    });

    const nextIdx = findNextInputIndex(slots, cursorIndex + 1);
    if (nextIdx === -1) {
      completedRef.current = true;
      setCursorIndex(-1);
      onComplete({
        guessesUsed: nextGuesses,
        wrongAttempts,
        revealedAnswer: false,
      });
    } else {
      setCursorIndex(nextIdx);
    }
  }, [cursorIndex, slots, guessesUsed, wrongAttempts, onComplete]);

  const handleRevealAll = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    const fullMap: Record<number, string> = {};
    for (const s of slots) {
      if (s.isInput) fullMap[s.index] = s.char;
    }
    setFilledMap(fullMap);
    setCursorIndex(-1);
    onComplete({
      guessesUsed,
      wrongAttempts,
      revealedAnswer: true,
    });
  }, [slots, guessesUsed, wrongAttempts, onComplete]);

  // Global keyboard listener for desktop typing
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (completedRef.current) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      // Ignore if typing in the hidden mobile input (handled by onChange there)
      if (e.target === mobileInputRef.current) {
        if (e.key === "Tab") {
          e.preventDefault();
          handleGuessLetter();
        }
        return;
      }

      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      if (e.key === "Tab") {
        e.preventDefault();
        handleGuessLetter();
        return;
      }

      if (e.key.length === 1 && isTypeableChar(e.key)) {
        e.preventDefault();
        handleCharacterInput(e.key);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleCharacterInput, handleGuessLetter]);

  const handleMobileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    if (!val) return;
    const lastChar = val.slice(-1);
    handleCharacterInput(lastChar);
    e.target.value = "";
  };

  return (
    <div className="space-y-6">
      {/* Prompt Card */}
      <div className="rounded-3xl border border-border bg-card p-6 text-center shadow-sm sm:p-8">
        {/* Badges */}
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
            Việt → Anh
          </span>
        </div>

        {/* Vietnamese Meaning */}
        <h2 className="text-2xl font-bold tracking-tight text-card-foreground sm:text-3xl">
          {item.meaning || "(Chưa có nghĩa tiếng Việt)"}
        </h2>

        {/* Context Hint Toggle */}
        {item.context && (
          <div className="mt-4">
            <button
              type="button"
              onClick={() => setShowContext((s) => !s)}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
            >
              <HelpCircle className="h-3.5 w-3.5 text-primary" />
              <span>
                {showContext
                  ? "Ẩn hoàn cảnh sử dụng"
                  : "Gợi ý hoàn cảnh sử dụng"}
              </span>
            </button>

            {showContext && (
              <p className="mx-auto mt-3 max-w-xl rounded-xl border border-primary/20 bg-primary/5 px-4 py-2.5 text-sm text-foreground">
                {item.context}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Letter-by-letter Hangman Slots */}
      <div
        onClick={() => mobileInputRef.current?.focus()}
        className="relative cursor-text rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-8"
      >
        {/* Hidden input for mobile virtual keyboards */}
        <input
          ref={mobileInputRef}
          type="text"
          inputMode="text"
          autoCapitalize="none"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          aria-label="Nhập ký tự từ vựng"
          onChange={handleMobileInputChange}
          className="pointer-events-none absolute h-0 w-0 opacity-0"
        />

        <div className="flex flex-wrap items-center justify-center gap-y-4">
          {wordGroups.map((group, gIdx) => {
            if (group.length === 1 && group[0].char === " ") {
              return (
                <div
                  key={`space-${gIdx}`}
                  className="w-5 sm:w-7"
                  aria-hidden="true"
                />
              );
            }

            return (
              <div
                key={`group-${gIdx}`}
                className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2"
              >
                {group.map((slot) => {
                  if (!slot.isInput) {
                    return (
                      <span
                        key={slot.index}
                        className="flex h-12 items-end justify-center px-0.5 pb-1 text-2xl font-bold text-muted-foreground sm:h-14 sm:text-3xl"
                      >
                        {slot.char}
                      </span>
                    );
                  }

                  const filledChar = filledMap[slot.index];
                  const isActive = slot.index === cursorIndex;
                  const isGuessed = guessedIndices.has(slot.index);
                  const isError = isActive && isErrorFlashing;

                  return (
                    <div
                      key={
                        isError ? `${slot.index}-${errorShakeKey}` : slot.index
                      }
                      className={`flex h-12 w-10 items-center justify-center rounded-xl border-2 font-mono text-2xl font-bold transition-all sm:h-14 sm:w-12 sm:text-3xl ${
                        isError
                          ? "animate-shake border-rose-500 bg-rose-500/15 text-rose-600 dark:text-rose-400"
                          : filledChar
                            ? isGuessed
                              ? "border-amber-500/60 bg-amber-500/10 text-amber-600 dark:text-amber-400"
                              : "border-emerald-500/60 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                            : isActive
                              ? "border-primary bg-primary/10 text-primary shadow-sm ring-4 ring-primary/15"
                              : "border-border bg-muted/40 text-muted-foreground"
                      }`}
                    >
                      {filledChar ? (
                        filledChar
                      ) : isActive ? (
                        <span className="h-6 w-0.5 animate-pulse rounded-full bg-primary" />
                      ) : (
                        <span className="mt-4 h-0.5 w-4 rounded-full bg-muted-foreground/40" />
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>

        {/* Helper Hint & Action Buttons */}
        <div className="mt-7 flex flex-col items-center justify-between gap-3 border-t border-border/70 pt-5 sm:flex-row">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Keyboard className="h-4 w-4" />
            <span>
              Gõ trực tiếp trên bàn phím (chạm vào ô trên mobile) •{" "}
              <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[11px]">
                Tab
              </kbd>{" "}
              để Guess
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleGuessLetter();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2 text-sm font-semibold text-amber-700 transition-colors hover:bg-amber-500/20 dark:text-amber-400"
            >
              <Lightbulb className="h-4 w-4" />
              <span>
                Guess (Gợi ý){guessesUsed > 0 ? ` (${guessesUsed})` : ""}
              </span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleRevealAll();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3.5 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <Eye className="h-4 w-4" />
              <span>Xem đáp án</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
