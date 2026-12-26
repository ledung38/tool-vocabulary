"use client";

import React, { useMemo, useState } from "react";
import { Search, Volume2 } from "lucide-react";
import { VocabItem, VocabStatus } from "../types";
import { speakEnglish } from "../utils/speech";

interface WordBankTableProps {
  words: VocabItem[];
  onUpdateStatus: (id: string, status: VocabStatus) => Promise<void>;
  onOpenDataManager: () => void;
}

const PAGE_SIZE = 30;

export function WordBankTable({
  words,
  onUpdateStatus,
  onOpenDataManager,
}: WordBankTableProps) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return words.filter((w) => {
      if (statusFilter !== "ALL") {
        if (statusFilter === "UNSET" && w.status !== "") return false;
        if (statusFilter !== "UNSET" && w.status !== statusFilter) return false;
      }
      if (!q) return true;
      return (
        String(w.stt).includes(q) ||
        w.word.toLowerCase().includes(q) ||
        w.meaning.toLowerCase().includes(q) ||
        w.level.toLowerCase().includes(q) ||
        w.partOfSpeech.toLowerCase().includes(q)
      );
    });
  }, [words, query, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  );

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Tìm từ vựng, nghĩa, level, từ loại..."
            className="w-full rounded-xl border border-border bg-card py-2.5 pr-4 pl-10 text-sm text-foreground outline-none focus:border-primary"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { value: "ALL", label: "Tất cả" },
            { value: "UNSET", label: "Chưa học" },
            { value: "FALSE", label: "FALSE" },
            { value: "Later", label: "Later" },
            { value: "Pass", label: "Pass" },
          ].map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => {
                setStatusFilter(opt.value);
                setPage(1);
              }}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                statusFilter === opt.value
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground hover:text-foreground"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      {words.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card p-10 text-center">
          <p className="text-sm text-muted-foreground">
            Kho từ vựng đang trống.
          </p>
          <button
            type="button"
            onClick={onOpenDataManager}
            className="mt-3 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
          >
            Nạp dữ liệu ngay
          </button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-muted/50 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="w-16 px-3 py-3 text-center">STT</th>
                  <th className="px-4 py-3">Từ vựng</th>
                  <th className="px-3 py-3">Level</th>
                  <th className="px-3 py-3">Từ loại</th>
                  <th className="px-4 py-3">Nghĩa</th>
                  <th className="px-4 py-3 text-right">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {pageItems.map((item) => (
                  <tr
                    key={item.id}
                    className="transition-colors hover:bg-muted/30"
                  >
                    <td className="px-3 py-3 text-center font-mono text-xs font-semibold text-muted-foreground">
                      {item.stt}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => speakEnglish(item.word)}
                          aria-label={`Nghe phát âm ${item.word}`}
                          className="rounded-lg p-1 text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary"
                        >
                          <Volume2 className="h-4 w-4" />
                        </button>
                        <div>
                          <p className="font-semibold text-foreground">
                            {item.word}
                          </p>
                          {item.ipa && (
                            <p className="font-mono text-xs text-muted-foreground">
                              {item.ipa}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <span className="inline-block rounded-md bg-muted px-2 py-0.5 text-xs font-semibold text-foreground">
                        {item.level}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-xs text-muted-foreground">
                      {item.partOfSpeech || "—"}
                    </td>
                    <td className="max-w-xs px-4 py-3 text-foreground">
                      {item.meaning}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        {(["Pass", "Later", "FALSE"] as VocabStatus[]).map(
                          (st) => {
                            const active = item.status === st;
                            const activeClass =
                              st === "Pass"
                                ? "bg-emerald-500 text-white border-emerald-500"
                                : st === "Later"
                                  ? "bg-amber-500 text-white border-amber-500"
                                  : "bg-rose-500 text-white border-rose-500";
                            return (
                              <button
                                key={st}
                                type="button"
                                onClick={() =>
                                  onUpdateStatus(item.id, active ? "" : st)
                                }
                                className={`rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors ${
                                  active
                                    ? activeClass
                                    : "border-border bg-background text-muted-foreground hover:text-foreground"
                                }`}
                              >
                                {st}
                              </button>
                            );
                          },
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between border-t border-border bg-muted/30 px-4 py-3 text-xs text-muted-foreground">
            <span>
              Hiển thị {pageItems.length} / {filtered.length} từ
            </span>
            {totalPages > 1 && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-border bg-card px-2.5 py-1 font-medium text-foreground disabled:opacity-40"
                >
                  Trước
                </button>
                <span>
                  Trang {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="rounded-lg border border-border bg-card px-2.5 py-1 font-medium text-foreground disabled:opacity-40"
                >
                  Sau
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
