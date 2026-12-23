"use client";

import React, { useEffect, useState } from "react";
import {
  BookOpen,
  Database,
  Layers,
  Moon,
  Sun,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useTheme } from "next-themes";

export type AppTab = "setup" | "bank";

interface VocabHeaderProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  wordCount: number;
  autoPlayAudio: boolean;
  onToggleAutoPlay: () => void;
  onOpenDataManager: () => void;
  isQuizActive: boolean;
}

export function VocabHeader({
  activeTab,
  onTabChange,
  wordCount,
  autoPlayAudio,
  onToggleAutoPlay,
  onOpenDataManager,
  isQuizActive,
}: VocabHeaderProps) {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isDark = mounted && resolvedTheme === "dark";

  return (
    <header className="sticky top-0 z-30 border-b border-border/70 bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
        {/* Brand */}
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
            <BookOpen className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <span className="block text-base font-bold tracking-tight text-foreground">
              VocabFlow
            </span>
            <span className="hidden text-xs text-muted-foreground sm:block">
              Học từ vựng tương tác
            </span>
          </div>
        </div>

        {/* Navigation Tabs (hidden during active quiz to keep focus) */}
        {!isQuizActive && (
          <nav
            aria-label="Điều hướng chính"
            className="flex items-center rounded-xl border border-border bg-muted/60 p-1"
          >
            <button
              type="button"
              onClick={() => onTabChange("setup")}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-all ${
                activeTab === "setup"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Layers className="h-4 w-4" />
              <span>Học tập</span>
            </button>
            <button
              type="button"
              onClick={() => onTabChange("bank")}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-all ${
                activeTab === "bank"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Database className="h-4 w-4" />
              <span>Kho từ</span>
              <span className="ml-0.5 rounded-full bg-primary/15 px-1.5 py-0.5 text-[11px] font-semibold text-primary">
                {wordCount}
              </span>
            </button>
          </nav>
        )}

        {/* Right Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {!isQuizActive && (
            <button
              type="button"
              onClick={onOpenDataManager}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-2 text-xs font-medium text-foreground shadow-xs transition-colors hover:bg-accent sm:text-sm"
            >
              <Database className="h-4 w-4 text-primary" />
              <span className="hidden sm:inline">Dữ liệu</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleAutoPlay}
            title={
              autoPlayAudio
                ? "Đang bật tự động phát âm"
                : "Đang tắt tự động phát âm"
            }
            aria-label="Bật hoặc tắt tự động phát âm"
            className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border transition-colors ${
              autoPlayAudio
                ? "border-primary/40 bg-primary/10 text-primary"
                : "border-border bg-card text-muted-foreground hover:text-foreground"
            }`}
          >
            {autoPlayAudio ? (
              <Volume2 className="h-4 w-4" />
            ) : (
              <VolumeX className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setTheme(isDark ? "light" : "dark")}
            title={
              isDark ? "Chuyển sang chế độ sáng" : "Chuyển sang chế độ tối"
            }
            aria-label="Chuyển đổi giao diện Sáng/Tối"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            {mounted ? (
              isDark ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )
            ) : (
              <Sun className="h-4 w-4 opacity-50" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
