import {
  buildHangmanSlots,
  checkVietnameseMeaning,
  findNextInputIndex,
} from "@/modules/vocabulary/utils/matching";
import {
  mergeVocabLists,
  parseCsvText,
} from "@/modules/vocabulary/utils/spreadsheet";

describe("vocabulary matching utilities", () => {
  test("buildHangmanSlots marks spaces and punctuation as non-input", () => {
    const slots = buildHangmanSlots("So what if...?");
    expect(
      slots
        .filter((s) => s.isInput)
        .map((s) => s.char)
        .join(""),
    ).toBe("Sowhatif");
    expect(slots[2]).toEqual({ index: 2, char: " ", isInput: false });
    expect(slots[slots.length - 1]).toEqual({
      index: slots.length - 1,
      char: "?",
      isInput: false,
    });
    expect(findNextInputIndex(slots, 2)).toBe(3);
  });

  test("checkVietnameseMeaning matches single synonym, accent-free, and fuzzy", () => {
    const target = "Không ngờ rằng, nghĩ lại mới thấy";
    expect(checkVietnameseMeaning("không ngờ rằng", target).isCorrect).toBe(
      true,
    );
    expect(checkVietnameseMeaning("nghi lai moi thay", target).isCorrect).toBe(
      true,
    );
    expect(checkVietnameseMeaning("không ngờ rang", target).isCorrect).toBe(
      true,
    );
    expect(checkVietnameseMeaning("hoàn toàn sai", target).isCorrect).toBe(
      false,
    );
  });

  test("parseCsvText parses 10-column schema and mergeVocabLists deduplicates", () => {
    const csv = [
      "Từ vựng,Level,Từ loại,Phát âm (US),Tiếng âm (VN),Nghĩa,Hoàn cảnh sử dụng,Đồng / Trái nghĩa,Ví dụ,status",
      'To think that...,B2,structure,/tə θɪŋk ðæt/,tơ thinh-k đát,"Không ngờ rằng, nghĩ lại mới thấy",Diễn tả sự bất ngờ.,Syn: Imagine that | Ant: Expect that,To think that she learned English!,Pass',
      'Even,A2,adv,/ˈiː.vən/,i-vần,"Thậm chí, ngay cả",Nhấn mạnh.,Syn: Still | Ant: Hardly,This tool is even better.,',
    ].join("\n");

    const parsed = parseCsvText(csv);
    expect(parsed).toHaveLength(2);
    expect(parsed[0].word).toBe("To think that...");
    expect(parsed[0].status).toBe("Pass");
    expect(parsed[1].status).toBe("");

    const merged = mergeVocabLists([parsed[0]], parsed, "merge");
    expect(merged.summary.added).toBe(1);
    expect(merged.summary.skippedDuplicates).toBe(1);
    expect(merged.items).toHaveLength(2);
  });
});
