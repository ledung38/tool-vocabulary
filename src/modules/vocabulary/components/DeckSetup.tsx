"use client";

import React, { useMemo } from "react";
import {
  CheckCircle2,
  Clock,
  Database,
  Filter,
  Keyboard,
  Languages,
  Play,
  RotateCcw,
  Shuffle,
  Sparkles,
  XCircle,
} from "lucide-react";
import { LEVEL_ORDER, STATUS_OPTIONS } from "../constants";
import { FilterConfig, QuizMode, StatusFilterValue, VocabItem } from "../types";

interface DeckSetupProps {
  words: VocabItem[];
  filter: FilterConfig;
  onFilterChange: (next: FilterConfig) => void;
  filteredWords: VocabItem[];
  onStartQuiz: () => void;
  onOpenDataManager: () => void;
  onLoadSampleData: () => Promise<void>;
  onQuickImportSheet: () => Promise<void>;
  isQuickImporting: boolean;
}

const LIMIT_PRESETS = [10, 20, 30, 50, 0];

export function DeckSetup({
  words,
  filter,
  onFilterChange,
  filteredWords,
  onStartQuiz,
  onOpenDataManager,
  onLoadSampleData,
  onQuickImportSheet,
  isQuickImporting,
}: DeckSetupProps) {
  // Compute statistics
  const stats = useMemo(() => {
    let pass = 0;
    let later = 0;
    let failed = 0;
    let unset = 0;
    for (const w of words) {
      if (w.status === "Pass") pass++;
      else if (w.status === "Later") later++;
      else if (w.status === "FALSE") failed++;
      else unset++;
    }
    return { total: words.length, pass, later, failed, unset };
  }, [words]);

  // Unique sorted levels
  const availableLevels = useMemo(() => {
    const set = new Set(words.map((w) => w.level || "Khác"));
    return Array.from(set).sort((a, b) => {
      const ia = LEVEL_ORDER.indexOf(a);
      const ib = LEVEL_ORDER.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.localeCompare(b);
    });
  }, [words]);

  // Unique parts of speech
  const availablePos = useMemo(() => {
    const counts = new Map<string, number>();
    for (const w of words) {
      const pos = w.partOfSpeech.trim();
      if (!pos) continue;
      counts.set(pos, (counts.get(pos) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([pos]) => pos);
  }, [words]);

  const toggleLevel = (lvl: string) => {
    const next = filter.levels.includes(lvl)
      ? filter.levels.filter((x) => x !== lvl)
      : [...filter.levels, lvl];
    onFilterChange({ ...filter, levels: next });
  };

  const toggleStatus = (st: StatusFilterValue) => {
    const next = filter.statuses.includes(st)
      ? filter.statuses.filter((x) => x !== st)
      : [...filter.statuses, st];
    onFilterChange({ ...filter, statuses: next });
  };

  const togglePos = (pos: string) => {
    const next = filter.partsOfSpeech.includes(pos)
      ? filter.partsOfSpeech.filter((x) => x !== pos)
      : [...filter.partsOfSpeech, pos];
    onFilterChange({ ...filter, partsOfSpeech: next });
  };

  const resetFilters = () => {
    onFilterChange({
      ...filter,
      levels: [],
      statuses: [],
      partsOfSpeech: [],
      startStt: null,
    });
  };

  const sessionPreview = useMemo(() => {
    return filter.limit > 0
      ? filteredWords.slice(0, filter.limit)
      : filteredWords;
  }, [filteredWords, filter.limit]);

  const sessionCount = sessionPreview.length;
  const sttRangeLabel =
    sessionPreview.length > 0
      ? sessionPreview.length === 1
        ? `STT ${sessionPreview[0].stt}`
        : `STT ${sessionPreview[0].stt} – ${sessionPreview[sessionPreview.length - 1].stt}`
      : null;

  // Empty state
  if (words.length === 0) {
    return (
      <div className="mx-auto max-w-2xl py-8">
        <div className="rounded-3xl border border-border bg-card p-8 text-center shadow-sm sm:p-10">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/15 text-primary">
            <Sparkles className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-card-foreground sm:text-3xl">
            Bắt đầu học từ vựng tiếng Anh
          </h1>
          <p className="mx-auto mt-2.5 max-w-lg text-sm leading-relaxed text-muted-foreground">
            Nạp bảng từ vựng từ file Excel (.xlsx), CSV, hoặc Google Sheets của
            bạn. Mọi tiến độ học sẽ được lưu tự động trên trình duyệt.
          </p>

          <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <button
              type="button"
              onClick={onQuickImportSheet}
              disabled={isQuickImporting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground shadow-sm transition-opacity hover:opacity-90 disabled:opacity-60 sm:w-auto"
            >
              <Database className="h-4 w-4" />
              <span>
                {isQuickImporting
                  ? "Đang tải Google Sheet..."
                  : "Nạp nhanh từ Google Sheet (sheet-3)"}
              </span>
            </button>

            <button
              type="button"
              onClick={onLoadSampleData}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-primary/40 bg-primary/10 px-5 py-3 text-sm font-semibold text-primary transition-colors hover:bg-primary/15 sm:w-auto"
            >
              <Sparkles className="h-4 w-4" />
              <span>Dùng dữ liệu mẫu (12 từ)</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenDataManager}
            className="mt-4 text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            Hoặc tải lên file .xlsx / .csv từ máy tính
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Summary Stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <StatCard
          label="Tổng số từ"
          value={stats.total}
          accent="text-foreground"
        />
        <StatCard
          label="Pass"
          value={stats.pass}
          accent="text-emerald-600 dark:text-emerald-400"
          icon={<CheckCircle2 className="h-4 w-4 text-emerald-500" />}
        />
        <StatCard
          label="Later"
          value={stats.later}
          accent="text-amber-600 dark:text-amber-400"
          icon={<Clock className="h-4 w-4 text-amber-500" />}
        />
        <StatCard
          label="FALSE"
          value={stats.failed}
          accent="text-rose-600 dark:text-rose-400"
          icon={<XCircle className="h-4 w-4 text-rose-500" />}
        />
        <StatCard
          label="Chưa học"
          value={stats.unset}
          accent="text-muted-foreground"
          className="col-span-2 sm:col-span-1"
        />
      </div>

      {/* Mode Selection */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <ModeCard
          mode="vi-to-en"
          active={filter.mode === "vi-to-en"}
          onSelect={(m) => onFilterChange({ ...filter, mode: m })}
          icon={<Keyboard className="h-5 w-5" />}
          title="Chế độ 1: Việt → Anh"
          description="Nhìn nghĩa tiếng Việt, gõ từng ký tự tiếng Anh (Letter-by-letter Hangman) kèm nút Guess gợi ý."
        />
        <ModeCard
          mode="en-to-vi"
          active={filter.mode === "en-to-vi"}
          onSelect={(m) => onFilterChange({ ...filter, mode: m })}
          icon={<Languages className="h-5 w-5" />}
          title="Chế độ 2: Anh → Việt"
          description="Nhìn từ tiếng Anh & nghe phát âm US, gõ nghĩa tiếng Việt (chấm thông minh nhiều từ đồng nghĩa)."
        />
      </div>

      {/* Filters Card */}
      <div className="rounded-2xl border border-border bg-card p-5 shadow-xs sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-primary" />
            <h2 className="text-base font-semibold text-card-foreground">
              Bộ lọc danh sách học
            </h2>
          </div>
          {(filter.levels.length > 0 ||
            filter.statuses.length > 0 ||
            filter.partsOfSpeech.length > 0 ||
            filter.startStt !== null) && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Đặt lại bộ lọc</span>
            </button>
          )}
        </div>

        <div className="space-y-5">
          {/* Level Filter */}
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Level (bỏ trống = tất cả)
            </p>
            <div className="flex flex-wrap gap-2">
              {availableLevels.map((lvl) => {
                const selected = filter.levels.includes(lvl);
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => toggleLevel(lvl)}
                    className={`rounded-xl border px-3.5 py-1.5 text-sm font-medium transition-all ${
                      selected
                        ? "border-primary bg-primary text-primary-foreground shadow-xs"
                        : "border-border bg-background text-foreground hover:border-primary/50"
                    }`}
                  >
                    {lvl}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Status Filter */}
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Trạng thái (status)
            </p>
            <div className="flex flex-wrap gap-2">
              {STATUS_OPTIONS.map((opt) => {
                const selected = filter.statuses.includes(opt.value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => toggleStatus(opt.value)}
                    className={`rounded-xl border px-3.5 py-1.5 text-sm font-medium transition-all ${
                      selected
                        ? "border-primary bg-primary text-primary-foreground shadow-xs"
                        : "border-border bg-background text-foreground hover:border-primary/50"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Part of Speech Filter */}
          {availablePos.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Từ loại (tùy chọn)
              </p>
              <div className="flex flex-wrap gap-1.5">
                {availablePos.map((pos) => {
                  const selected = filter.partsOfSpeech.includes(pos);
                  return (
                    <button
                      key={pos}
                      type="button"
                      onClick={() => togglePos(pos)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-all ${
                        selected
                          ? "border-primary bg-primary/15 text-primary"
                          : "border-border bg-background text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {pos}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Start STT Filter */}
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Bắt đầu từ STT (bỏ trống = từ đầu)
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="number"
                min={1}
                inputMode="numeric"
                value={filter.startStt ?? ""}
                onChange={(e) => {
                  const raw = e.target.value.trim();
                  if (!raw) {
                    onFilterChange({ ...filter, startStt: null });
                    return;
                  }
                  const parsed = Number.parseInt(raw, 10);
                  onFilterChange({
                    ...filter,
                    startStt: Number.isFinite(parsed) && parsed > 0 ? parsed : null,
                  });
                }}
                placeholder="VD: 150"
                className="w-36 rounded-xl border border-border bg-background px-3.5 py-1.5 text-sm font-medium text-foreground outline-none transition-colors focus:border-primary"
              />
              {filter.startStt !== null && (
                <button
                  type="button"
                  onClick={() => onFilterChange({ ...filter, startStt: null })}
                  className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
                >
                  Xóa STT
                </button>
              )}
              {filter.startStt !== null && sttRangeLabel && (
                <span className="text-xs text-muted-foreground">
                  Sẽ lấy: <strong className="text-primary">{sttRangeLabel}</strong>
                </span>
              )}
            </div>
          </div>

          {/* Session Options: Shuffle + Limit */}
          <div className="flex flex-col justify-between gap-4 border-t border-border pt-4 sm:flex-row sm:items-center">
            {/* Shuffle toggle */}
            <label className="inline-flex cursor-pointer items-center gap-2.5 select-none">
              <input
                type="checkbox"
                checked={filter.shuffle}
                onChange={(e) =>
                  onFilterChange({ ...filter, shuffle: e.target.checked })
                }
                className="h-4 w-4 accent-primary"
              />
              <Shuffle className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm font-medium text-foreground">
                Trộn ngẫu nhiên (Shuffle)
              </span>
            </label>

            {/* Limit per session */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-muted-foreground">
                Số từ/phiên:
              </span>
              <div className="flex items-center gap-1">
                {LIMIT_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => onFilterChange({ ...filter, limit: preset })}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                      filter.limit === preset
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {preset === 0 ? "Tất cả" : preset}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Start Action Bar */}
      <div className="flex flex-col items-center justify-between gap-4 rounded-2xl border border-primary/25 bg-primary/5 p-5 sm:flex-row">
        <div>
          <p className="text-sm font-semibold text-foreground">
            Tìm thấy{" "}
            <span className="text-primary">{filteredWords.length}</span> từ khớp
            bộ lọc
          </p>
          <p className="text-xs text-muted-foreground">
            Phiên học này sẽ gồm{" "}
            <strong className="text-foreground">{sessionCount} từ</strong>
            {sttRangeLabel ? (
              <>
                {" "}
                (<strong className="text-foreground">{sttRangeLabel}</strong>)
              </>
            ) : null}{" "}
            theo chế độ{" "}
            <strong>
              {filter.mode === "vi-to-en" ? "Việt → Anh" : "Anh → Việt"}
            </strong>
            .
          </p>
        </div>

        <button
          type="button"
          disabled={sessionCount === 0}
          onClick={onStartQuiz}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3.5 text-base font-bold text-primary-foreground shadow-md transition-all hover:opacity-95 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
        >
          <Play className="h-5 w-5 fill-current" />
          <span>Bắt đầu học ({sessionCount} từ)</span>
        </button>
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  accent,
  icon,
  className = "",
}: {
  label: string;
  value: number;
  accent: string;
  icon?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-2xl border border-border bg-card p-3.5 shadow-xs ${className}`}
    >
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>{label}</span>
        {icon}
      </div>
      <p className={`mt-1 text-2xl font-bold tracking-tight ${accent}`}>
        {value}
      </p>
    </div>
  );
}

function ModeCard({
  mode,
  active,
  onSelect,
  icon,
  title,
  description,
}: {
  mode: QuizMode;
  active: boolean;
  onSelect: (mode: QuizMode) => void;
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <button
      type="button"
      onClick={() => onSelect(mode)}
      className={`flex items-start gap-3.5 rounded-2xl border p-4 text-left transition-all ${
        active
          ? "border-primary bg-primary/8 ring-2 ring-primary/20"
          : "border-border bg-card hover:border-primary/40"
      }`}
    >
      <div
        className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
          active
            ? "bg-primary text-primary-foreground"
            : "bg-muted text-muted-foreground"
        }`}
      >
        {icon}
      </div>
      <div>
        <p className="text-sm font-bold text-foreground">{title}</p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          {description}
        </p>
      </div>
    </button>
  );
}
