export type VocabStatus = "Pass" | "FALSE" | "Later" | "";

export interface VocabItem {
  /** Normalized unique identifier (lowercase trimmed word) */
  id: string;
  /** 0. Số thứ tự (STT) từ file Excel/CSV */
  stt: number;
  /** 1. Từ vựng */
  word: string;
  /** 2. Level (A1, A2, B1, B2, C1, ...) */
  level: string;
  /** 3. Từ loại (n, v, adj, adv, phrase, structure, ...) */
  partOfSpeech: string;
  /** 4. Phát âm (US) - IPA */
  ipa: string;
  /** 5. Tiếng âm (VN) */
  vnPronunciation: string;
  /** 6. Nghĩa tiếng Việt */
  meaning: string;
  /** 7. Hoàn cảnh sử dụng */
  context: string;
  /** 8. Đồng / Trái nghĩa */
  synonymsAntonyms: string;
  /** 9. Ví dụ */
  example: string;
  /** 10. status */
  status: VocabStatus;
  /** Timestamp of last update */
  updatedAt: number;
}

export type QuizMode = "vi-to-en" | "en-to-vi";

export type StatusFilterValue = "Pass" | "FALSE" | "Later" | "UNSET";

export interface FilterConfig {
  levels: string[];
  statuses: StatusFilterValue[];
  partsOfSpeech: string[];
  /** Optional starting STT (inclusive). Null means no lower bound. */
  startStt: number | null;
  shuffle: boolean;
  /** 0 means unlimited (all matching words) */
  limit: number;
  mode: QuizMode;
}

export interface WordAttemptResult {
  wordId: string;
  word: string;
  guessesUsed: number;
  wrongAttempts: number;
  revealedAnswer: boolean;
  cleanCorrect: boolean;
  assignedStatus: VocabStatus;
}

export interface SessionStats {
  totalWords: number;
  completedWords: number;
  cleanCorrectCount: number;
  totalWrongAttempts: number;
  totalGuessesUsed: number;
  results: WordAttemptResult[];
}

export interface ImportSummary {
  totalParsed: number;
  added: number;
  skippedDuplicates: number;
  replaced?: boolean;
}
