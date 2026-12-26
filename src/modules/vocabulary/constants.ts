import { VocabItem, VocabStatus } from "./types";

export const DEFAULT_GOOGLE_SHEET_URL =
  "https://docs.google.com/spreadsheets/d/1QnraxOS4pQKtuRdrjnMMFvdOYG0tdLnrkxETL3amOHM/edit?gid=1078871521#gid=1078871521";

export const EXPORT_HEADERS = [
  "STT",
  "Từ vựng",
  "Level",
  "Từ loại",
  "Phát âm (US)",
  "Tiếng âm (VN)",
  "Nghĩa",
  "Hoàn cảnh sử dụng",
  "Đồng / Trái nghĩa",
  "Ví dụ",
  "status",
] as const;

export const LEVEL_ORDER = ["A1", "A2", "B1", "B2", "C1", "C2"];

export const STATUS_OPTIONS: {
  value: "Pass" | "Later" | "FALSE" | "UNSET";
  label: string;
}[] = [
  { value: "UNSET", label: "Chưa học" },
  { value: "FALSE", label: "FALSE" },
  { value: "Later", label: "Later" },
  { value: "Pass", label: "Pass" },
];

export function normalizeWordId(word: string, meaning?: string): string {
  const normWord = word.trim().toLowerCase().replace(/\s+/g, " ");
  const normMeaning = (meaning ?? "").trim().toLowerCase().replace(/\s+/g, " ");
  return normMeaning ? `${normWord}::${normMeaning}` : normWord;
}

export function normalizeStatus(raw: unknown): VocabStatus {
  const val = String(raw ?? "")
    .trim()
    .toLowerCase();
  if (val === "pass" || val === "true" || val === "done") return "Pass";
  if (val === "false" || val === "fail") return "FALSE";
  if (val === "later" || val === "review") return "Later";
  if (val === "" || val === "chưa học" || val === "chua hoc" || val === "unset")
    return "";
  return "";
}

const RAW_SAMPLE_DATA: Omit<VocabItem, "id" | "stt" | "updatedAt">[] = [
  {
    word: "blue",
    level: "A1",
    partOfSpeech: "adj",
    ipa: "/bluː/",
    vnPronunciation: "blu",
    meaning: "màu xanh dương, buồn bã",
    context: "Mô tả màu sắc bầu trời, biển hoặc cảm xúc buồn (feeling blue).",
    synonymsAntonyms: "Syn: azure, sad | Ant: cheerful, happy",
    example: "The sky is clear and bright blue today.",
    status: "",
  },
  {
    word: "reliable",
    level: "A2",
    partOfSpeech: "adj",
    ipa: "/rɪˈlaɪ.ə.bəl/",
    vnPronunciation: "ri-lai-ơ-bồ",
    meaning: "đáng tin cậy",
    context:
      "Dùng cho người, thiết bị hoặc nguồn thông tin mà bạn có thể tin tưởng.",
    synonymsAntonyms: "Syn: trustworthy, dependable | Ant: unreliable",
    example: "She is a very reliable teammate who never misses a deadline.",
    status: "Later",
  },
  {
    word: "Instead of",
    level: "A2",
    partOfSpeech: "prep",
    ipa: "/ɪnˈsted əv/",
    vnPronunciation: "in-stét ợt",
    meaning: "thay vì",
    context:
      "Dùng để diễn tả sự lựa chọn phương án này thay cho phương án kia.",
    synonymsAntonyms: "Syn: rather than, in place of | Ant: as well as",
    example: "We decided to walk instead of taking a taxi.",
    status: "",
  },
  {
    word: "Even though",
    level: "B1",
    partOfSpeech: "conj",
    ipa: "/ˈiː.vən ðoʊ/",
    vnPronunciation: "i-vần dâu",
    meaning: "mặc dù, dù rằng",
    context:
      "Nói về một sự thật đã hoặc đang xảy ra, tương phản với vế còn lại.",
    synonymsAntonyms: "Syn: although, despite | Ant: because of",
    example: "He finished the task even though he was tired.",
    status: "Pass",
  },
  {
    word: "Messed up",
    level: "B1",
    partOfSpeech: "v (past)",
    ipa: "/mest ʌp/",
    vnPronunciation: "mét-st ắp",
    meaning: "làm hỏng việc, mắc sai lầm",
    context:
      "Dùng trong văn nói thân mật khi thừa nhận đã làm sai hoặc làm hỏng việc gì đó.",
    synonymsAntonyms: "Syn: ruined, botched | Ant: fixed, succeeded",
    example: "I really messed up the presentation today.",
    status: "FALSE",
  },
  {
    word: "figure out",
    level: "B1",
    partOfSpeech: "phrase",
    ipa: "/ˈfɪɡ.jər aʊt/",
    vnPronunciation: "phí-gơ ao-t",
    meaning: "tìm ra, hiểu ra, giải quyết",
    context:
      "Dùng khi suy nghĩ để tìm lời giải cho một vấn đề hoặc hiểu cách hoạt động.",
    synonymsAntonyms: "Syn: work out, solve | Ant: confuse, overlook",
    example: "Let's figure out why the API request is failing.",
    status: "",
  },
  {
    word: "To think that...",
    level: "B2",
    partOfSpeech: "structure",
    ipa: "/tə θɪŋk ðæt/",
    vnPronunciation: "tơ thinh-k đát",
    meaning: "không ngờ rằng, nghĩ lại mới thấy",
    context:
      "Diễn tả sự bất ngờ hoặc hoài niệm khi nhìn lại một việc đã xảy ra.",
    synonymsAntonyms: "Syn: imagine that | Ant: expect that",
    example: "To think that she learned English in just 6 months!",
    status: "Later",
  },
  {
    word: "So what if...?",
    level: "B2",
    partOfSpeech: "structure",
    ipa: "/soʊ wʌt ɪf/",
    vnPronunciation: "sâu quắt íp",
    meaning: "thì sao nếu..., có làm sao đâu nếu",
    context:
      "Dùng trong hội thoại để thể hiện thái độ không bận tâm tới một khả năng nào đó.",
    synonymsAntonyms: "Syn: what does it matter if | Ant: what a disaster if",
    example: "So what if it rains? We can still have fun indoors.",
    status: "",
  },
  {
    word: "breakthrough",
    level: "B2",
    partOfSpeech: "n",
    ipa: "/ˈbreɪk.θruː/",
    vnPronunciation: "brây-k-thru",
    meaning: "bước đột phá",
    context:
      "Dùng trong khoa học, công nghệ, y học hoặc công việc khi đạt tiến bộ lớn.",
    synonymsAntonyms: "Syn: advancement, discovery | Ant: setback, stagnation",
    example: "The new battery technology is a major breakthrough for EVs.",
    status: "FALSE",
  },
  {
    word: "inevitable",
    level: "B2",
    partOfSpeech: "adj",
    ipa: "/ɪˈnev.ɪ.tə.bəl/",
    vnPronunciation: "i-né-vi-tơ-bồ",
    meaning: "không thể tránh khỏi, tất yếu",
    context: "Mô tả một kết quả chắc chắn sẽ xảy ra dù có cố gắng ngăn cản.",
    synonymsAntonyms: "Syn: unavoidable, certain | Ant: avoidable, uncertain",
    example: "With rapid AI adoption, some workflow changes are inevitable.",
    status: "",
  },
  {
    word: "carry out",
    level: "B1",
    partOfSpeech: "phrase",
    ipa: "/ˈkær.i aʊt/",
    vnPronunciation: "ke-ri ao-t",
    meaning: "tiến hành, thực hiện",
    context:
      "Dùng trong bối cảnh công việc, nghiên cứu, thí nghiệm hoặc kế hoạch.",
    synonymsAntonyms: "Syn: execute, conduct | Ant: abandon, cancel",
    example: "The team will carry out user interviews next week.",
    status: "Pass",
  },
  {
    word: "overwhelmed",
    level: "B2",
    partOfSpeech: "adj",
    ipa: "/ˌoʊ.vɚˈwelmd/",
    vnPronunciation: "âu-vơ-queo-md",
    meaning: "choáng ngợp, quá tải",
    context: "Diễn tả cảm giác bị áp lực vì quá nhiều việc hoặc xúc động mạnh.",
    synonymsAntonyms: "Syn: swamped, overloaded | Ant: calm, in control",
    example: "Don't feel overwhelmed; just tackle one feature at a time.",
    status: "Later",
  },
];

export function createSampleVocabData(): VocabItem[] {
  const now = Date.now();
  return RAW_SAMPLE_DATA.map((item, idx) => ({
    ...item,
    id: normalizeWordId(item.word, item.meaning),
    stt: idx + 1,
    updatedAt: now - idx * 1000,
  }));
}
