export interface HangmanSlot {
  index: number;
  char: string;
  /** True if user must type this character (alphanumeric); false for spaces & punctuation */
  isInput: boolean;
}

const INPUT_CHAR_REGEX = /^[a-zA-Z0-9]$/;

export function isTypeableChar(char: string): boolean {
  return INPUT_CHAR_REGEX.test(char);
}

/**
 * Splits a vocabulary word or phrase into character slots.
 * Spaces and punctuation (e.g. "Instead of", "So what if...?") are marked isInput: false
 * so they render automatically and are skipped during typing.
 */
export function buildHangmanSlots(word: string): HangmanSlot[] {
  return Array.from(word.trim()).map((char, index) => ({
    index,
    char,
    isInput: isTypeableChar(char),
  }));
}

/**
 * Groups Hangman slots into words separated by whitespace so phrases wrap cleanly on small screens.
 */
export function groupSlotsByWord(slots: HangmanSlot[]): HangmanSlot[][] {
  const groups: HangmanSlot[][] = [];
  let current: HangmanSlot[] = [];

  for (const slot of slots) {
    if (slot.char === " ") {
      if (current.length > 0) {
        groups.push(current);
        current = [];
      }
      groups.push([slot]);
    } else {
      current.push(slot);
    }
  }
  if (current.length > 0) {
    groups.push(current);
  }
  return groups;
}

export function findNextInputIndex(
  slots: HangmanSlot[],
  fromIndex: number,
): number {
  for (let i = fromIndex; i < slots.length; i++) {
    if (slots[i].isInput) return i;
  }
  return -1;
}

/**
 * Normalizes Vietnamese text for comparison.
 */
function normalizeText(str: string, stripDiacritics = false): string {
  let result = str
    .toLowerCase()
    .trim()
    .replace(/[.,!?;:"'()[\]{}…]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (stripDiacritics) {
    result = result
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d");
  }
  return result;
}

function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    new Array<number>(n + 1).fill(0),
  );
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost,
      );
    }
  }
  return dp[m][n];
}

function similarityRatio(a: string, b: string): number {
  if (!a && !b) return 1;
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 1;
  return 1 - levenshteinDistance(a, b) / maxLen;
}

export interface MeaningCheckResult {
  isCorrect: boolean;
  matchType: "exact" | "close" | "wrong";
  matchedCandidate?: string;
}

/**
 * Evaluates a user's Vietnamese meaning input against a target meaning that may contain
 * multiple comma/semicolon/slash-separated synonyms.
 */
export function checkVietnameseMeaning(
  userInput: string,
  targetMeaning: string,
): MeaningCheckResult {
  const normInput = normalizeText(userInput, false);
  const normInputPlain = normalizeText(userInput, true);

  if (!normInput) {
    return { isCorrect: false, matchType: "wrong" };
  }

  // Split target meaning into individual synonym candidates + full string
  const rawParts = targetMeaning
    .split(/[,;/|]/)
    .map((p) => p.replace(/\(.*?\)/g, "").trim())
    .filter(Boolean);

  const candidates = Array.from(new Set([targetMeaning.trim(), ...rawParts]));

  // 1. Exact match (with diacritics)
  for (const candidate of candidates) {
    if (normalizeText(candidate, false) === normInput) {
      return {
        isCorrect: true,
        matchType: "exact",
        matchedCandidate: candidate,
      };
    }
  }

  // 2. Exact match without diacritics (e.g. user missed a tone mark) or high similarity
  let bestScore = 0;
  let bestCandidate: string | undefined;

  for (const candidate of candidates) {
    const normCand = normalizeText(candidate, false);
    const normCandPlain = normalizeText(candidate, true);
    if (!normCandPlain) continue;

    if (normCandPlain === normInputPlain) {
      return {
        isCorrect: true,
        matchType: "close",
        matchedCandidate: candidate,
      };
    }

    const scoreAccented = similarityRatio(normInput, normCand);
    const scorePlain = similarityRatio(normInputPlain, normCandPlain);
    const score = Math.max(scoreAccented, scorePlain * 0.96);

    if (score > bestScore) {
      bestScore = score;
      bestCandidate = candidate;
    }
  }

  // Require >= 0.78 similarity (and at least 2 chars to avoid trivial 1-char false positives)
  if (normInputPlain.length >= 2 && bestScore >= 0.78) {
    return {
      isCorrect: true,
      matchType: "close",
      matchedCandidate: bestCandidate,
    };
  }

  return { isCorrect: false, matchType: "wrong" };
}
