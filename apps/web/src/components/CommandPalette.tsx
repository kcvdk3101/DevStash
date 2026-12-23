"use client";

import { Check, Copy, Search } from "lucide-react";
import { useEffect, useRef, type KeyboardEvent } from "react";
import { PinIcon } from "@/components/icons";
import {
  CARD_SURFACE_CLASS,
  ERROR_ALERT_CLASS,
  EYEBROW_MONO_CLASS,
  pillButtonClass,
} from "@/components/ui/primitives";
import { useCommandPalette } from "@/hooks/useCommandPalette";
import type { Snippet } from "@/lib/api";
import { getTechColor } from "@/lib/techColors";

export interface CommandPaletteProps {
  enabled: boolean;
  onSelectSnippet: (snippet: Snippet) => void;
}

/**
 * Keyboard-driven Cmd/Ctrl+K command palette for fast snippet lookup, selection, and clipboard copy.
 */
export function CommandPalette({ enabled, onSelectSnippet }: CommandPaletteProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const {
    open,
    query,
    setQuery,
    items,
    activeIndex,
    setActiveIndex,
    loading,
    error,
    copiedId,
    copyError,
    closePalette,
    moveNext,
    movePrev,
    selectItem,
    selectActive,
    copySnippet,
    copyActive,
    retry,
  } = useCommandPalette({ enabled, onSelectSnippet });

  useEffect(() => {
    if (open) {
      inputRef.current?.focus();
    }
  }, [open]);

  if (!enabled || !open) {
    return null;
  }

  function handleInputKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      moveNext();
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      movePrev();
      return;
    }
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      void copyActive();
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      selectActive();
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
      onClick={(e) => {
        if (e.target === e.currentTarget) closePalette();
      }}
      className="fixed inset-0 z-50 flex items-start justify-center bg-canvas/80 px-3 pt-[8vh] sm:px-4 sm:pt-[12vh] animate-ds-fade-in"
    >
      <div
        className={`w-full max-w-2xl overflow-hidden animate-ds-scale-in ${CARD_SURFACE_CLASS}`}
      >
        <div className="flex items-center gap-3 border-b border-hairline px-4 py-3">
          <Search aria-hidden="true" className="h-4 w-4 shrink-0 text-body-muted" />
          <input
            ref={inputRef}
            type="text"
            aria-label="Search snippets"
            placeholder="Search snippets by title, code, tag, or language..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleInputKeyDown}
            className="min-w-0 flex-1 bg-transparent text-sm text-ink placeholder:text-body-muted outline-none"
          />
          <kbd className="shrink-0 rounded-full border border-hairline bg-canvas-soft px-2 py-0.5 font-mono text-[11px] text-body-muted">
            ESC
          </kbd>
        </div>

        {copyError && (
          <p
            role="status"
            className="border-b border-hairline bg-rose-950/30 px-4 py-2 text-xs text-rose-300"
          >
            {copyError}
          </p>
        )}

        <div className="max-h-[60dvh] overflow-y-auto p-2 sm:max-h-96">
          {loading ? (
            <div role="status" aria-live="polite" className="space-y-2 p-2">
              <div className="h-10 animate-pulse rounded-lg bg-canvas-soft" />
              <div className="h-10 animate-pulse rounded-lg bg-canvas-soft" />
              <div className="h-10 animate-pulse rounded-lg bg-canvas-soft" />
              <p className={`pt-1 text-center ${EYEBROW_MONO_CLASS}`}>Searching snippets...</p>
            </div>
          ) : error ? (
            <div role="alert" className={`m-2 p-4 ${ERROR_ALERT_CLASS}`}>
              <p className="text-sm text-rose-300">{error}</p>
              <button
                type="button"
                onClick={() => void retry()}
                className={pillButtonClass("dangerOutline", "mt-3")}
              >
                Retry
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-body-muted">
              {query.trim()
                ? "No snippets match your search."
                : "No snippets saved yet."}
            </div>
          ) : (
            <ul role="listbox" aria-label="Matching snippets" className="space-y-1">
              {items.map((snippet, index) => {
                const isActive = index === activeIndex;
                const isCopied = copiedId === snippet.id;
                const langTech = getTechColor(snippet.language);

                return (
                  <li
                    key={snippet.id}
                    role="option"
                    aria-selected={isActive}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => selectItem(snippet)}
                    className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg border px-3 py-2.5 transition-colors ${
                      isActive
                        ? "border-border-hover bg-canvas-soft"
                        : "border-transparent bg-transparent hover:bg-canvas-soft/60"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        {snippet.isPinned && (
                          <span aria-label="Pinned" className="shrink-0 text-accent-sunset">
                            <PinIcon className="h-3 w-3" />
                          </span>
                        )}
                        <span className="truncate text-sm text-ink">{snippet.title}</span>
                        <span
                          className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[11px] uppercase tracking-[0.06em] ${langTech.badge}`}
                        >
                          {snippet.language}
                        </span>
                      </div>
                      {snippet.tags.length > 0 && (
                        <div className="mt-1 flex flex-wrap gap-1.5">
                          {snippet.tags.slice(0, 4).map((tag) => (
                            <span
                              key={tag}
                              className="font-mono text-[11px] text-body-muted"
                            >
                              #{tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      aria-label={isCopied ? `Copied ${snippet.title}` : `Copy ${snippet.title}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        void copySnippet(snippet);
                      }}
                      className={pillButtonClass(
                        isCopied ? "copySuccess" : "copy",
                        "flex shrink-0 items-center gap-1"
                      )}
                    >
                      {isCopied ? (
                        <Check className="h-3 w-3 animate-ds-pop" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      {isCopied ? "Copied" : "Copy"}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline bg-canvas-soft/60 px-4 py-2 font-mono text-[11px] text-body-muted">
          <div className="flex flex-wrap items-center gap-3">
            <span>↑↓ Navigate</span>
            <span>↵ Open</span>
            <span>⌘/Ctrl+↵ Copy</span>
            <span>Esc Close</span>
          </div>
          <span>⌘/Ctrl+K</span>
        </footer>
      </div>
    </div>
  );
}
