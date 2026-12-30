"use client";

import { ArrowLeft, Check, Copy, Search, SlidersHorizontal } from "lucide-react";
import { useEffect, useMemo, useRef, type KeyboardEvent } from "react";
import { PinIcon } from "@/components/icons";
import { TemplateFillBar } from "@/components/TemplateFillBar";
import {
  CARD_SURFACE_CLASS,
  ERROR_ALERT_CLASS,
  EYEBROW_MONO_CLASS,
  pillButtonClass,
} from "@/components/ui/primitives";
import { useCommandPalette } from "@/hooks/useCommandPalette";
import { useSnippetTemplate } from "@/hooks/useSnippetTemplate";
import type { Snippet } from "@/lib/api";
import { countTemplateTokens, parseTemplate } from "@/lib/template";
import { getTechColor } from "@/lib/techColors";

export interface CommandPaletteProps {
  enabled: boolean;
  onSelectSnippet: (snippet: Snippet) => void;
}

interface CommandPaletteFillViewProps {
  snippet: Snippet;
  copyError: string | null;
  onBack: () => void;
  onCopyText: (text: string) => Promise<boolean>;
  onClosePalette: () => void;
}

function CommandPaletteFillView({
  snippet,
  copyError,
  onBack,
  onCopyText,
  onClosePalette,
}: CommandPaletteFillViewProps) {
  const template = useSnippetTemplate(snippet.content, snippet.id);
  const copyFilledBtnRef = useRef<HTMLButtonElement | null>(null);
  const langTech = getTechColor(snippet.language);

  useEffect(() => {
    if (template.parsed.fields.length === 0) {
      copyFilledBtnRef.current?.focus();
    }
  }, [template.parsed.fields.length]);

  async function handleCopyFilled() {
    const ok = await onCopyText(template.filledContent);
    if (ok) {
      onClosePalette();
    }
  }

  async function handleCopyRaw() {
    const ok = await onCopyText(snippet.content);
    if (ok) {
      onClosePalette();
    }
  }

  function handleFieldKeyDown(e: KeyboardEvent<HTMLInputElement | HTMLSelectElement>) {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey || e.currentTarget instanceof HTMLInputElement)) {
      e.preventDefault();
      void handleCopyFilled();
    }
  }

  return (
    <>
      <div className="flex items-center justify-between gap-2 border-b border-hairline px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to search results"
            className={pillButtonClass(
              "outlineSm",
              "inline-flex min-h-10 shrink-0 items-center gap-1 sm:min-h-0"
            )}
          >
            <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
            Back
          </button>
          <span className="truncate text-sm text-ink">{snippet.title}</span>
          <span
            className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-xs uppercase tracking-[0.06em] ${langTech.badge}`}
          >
            {snippet.language}
          </span>
        </div>
        <kbd className="shrink-0 rounded-full border border-hairline bg-canvas-soft px-2 py-0.5 font-mono text-xs text-body-muted">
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

      <div className="max-h-[65dvh] space-y-3 overflow-y-auto p-3 sm:max-h-[28rem]">
        <TemplateFillBar
          parsed={template.parsed}
          values={template.values}
          revealedSecrets={template.revealedSecrets}
          systemTokens={template.systemTokens}
          onValueChange={template.setValue}
          onToggleSecret={template.toggleSecret}
          onReset={template.reset}
          onRegenerateUuid={template.regenerateUuid}
          idPrefix="palette"
          compact
          autoFocusFirst
          privacyNote="Esc clears temp values & returns to results."
          onInputKeyDown={handleFieldKeyDown}
          footerActions={
            <>
              <button
                type="button"
                onClick={() => void handleCopyRaw()}
                className={pillButtonClass("outlineSm", "min-h-10 sm:min-h-0")}
              >
                Copy Raw
              </button>
              <button
                ref={copyFilledBtnRef}
                type="button"
                onClick={() => void handleCopyFilled()}
                className={pillButtonClass(
                  "copy",
                  "inline-flex min-h-10 items-center gap-1.5 sm:min-h-0"
                )}
              >
                <Copy aria-hidden="true" className="h-3 w-3" />
                Copy Filled
              </button>
            </>
          }
        />

        <div className="overflow-hidden rounded-lg border border-hairline bg-canvas-rail">
          <div className="border-b border-hairline px-3 py-1.5 font-mono text-xs text-body-muted">
            Live preview (secrets masked)
          </div>
          <pre className="overflow-x-auto px-3 py-2.5 font-mono text-xs leading-5 text-ink">
            <code>{template.previewContent}</code>
          </pre>
        </div>
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline bg-canvas-soft/60 px-4 py-2 font-mono text-xs text-body-muted">
        <div className="flex flex-wrap items-center gap-3">
          <span>Tab Next</span>
          <span>↵ Copy Filled</span>
          <span>Esc Back</span>
        </div>
        <span>Inline Fill</span>
      </footer>
    </>
  );
}

/**
 * Keyboard-driven Cmd/Ctrl+K command palette for fast snippet lookup, selection,
 * inline parameterized filling, and clipboard copy.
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
    fillingSnippet,
    openFillView,
    closeFillView,
    closePalette,
    moveNext,
    movePrev,
    selectItem,
    selectActive,
    copySnippet,
    copyText,
    copyActive,
    retry,
  } = useCommandPalette({ enabled, onSelectSnippet });

  useEffect(() => {
    if (open && !fillingSnippet) {
      inputRef.current?.focus();
    }
  }, [open, fillingSnippet]);

  const templateMetaById = useMemo(() => {
    const map = new Map<string, { isParameterized: boolean; tokenCount: number }>();
    for (const item of items) {
      const parsed = parseTemplate(item.content);
      map.set(item.id, {
        isParameterized: parsed.isParameterized,
        tokenCount: countTemplateTokens(parsed),
      });
    }
    return map;
  }, [items]);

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
      const target = items[activeIndex];
      if (!target) return;
      const meta = templateMetaById.get(target.id);
      if (meta?.isParameterized) {
        openFillView(target);
      } else {
        void copyActive();
      }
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
        {fillingSnippet ? (
          <CommandPaletteFillView
            key={fillingSnippet.id}
            snippet={fillingSnippet}
            copyError={copyError}
            onBack={closeFillView}
            onCopyText={copyText}
            onClosePalette={closePalette}
          />
        ) : (
          <>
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
                    const meta = templateMetaById.get(snippet.id);
                    const isParameterized = Boolean(meta?.isParameterized);
                    const tokenCount = meta?.tokenCount ?? 0;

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
                          <div className="flex flex-wrap items-center gap-2">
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
                            {isParameterized && (
                              <span className="shrink-0 rounded-full border border-sky-400/40 bg-sky-400/10 px-2 py-0.5 font-mono text-[11px] text-sky-300">
                                {tokenCount} {tokenCount === 1 ? "token" : "tokens"}
                              </span>
                            )}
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

                        {isParameterized ? (
                          <button
                            type="button"
                            aria-label={`Fill and copy ${snippet.title}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              openFillView(snippet);
                            }}
                            className={pillButtonClass(
                              "copy",
                              "flex min-h-10 shrink-0 items-center gap-1 whitespace-nowrap sm:min-h-0"
                            )}
                          >
                            <SlidersHorizontal aria-hidden="true" className="h-3 w-3" />
                            Fill &amp; Copy
                          </button>
                        ) : (
                          <button
                            type="button"
                            aria-label={isCopied ? `Copied ${snippet.title}` : `Copy ${snippet.title}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              void copySnippet(snippet);
                            }}
                            className={pillButtonClass(
                              isCopied ? "copySuccess" : "copy",
                              "flex min-h-10 shrink-0 items-center gap-1 whitespace-nowrap sm:min-h-0"
                            )}
                          >
                            {isCopied ? (
                              <Check className="h-3 w-3 animate-ds-pop" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                            {isCopied ? "Copied" : "Copy"}
                          </button>
                        )}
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
                <span>⌘/Ctrl+↵ Fill or Copy</span>
                <span>Esc Close</span>
              </div>
              <span>⌘/Ctrl+K</span>
            </footer>
          </>
        )}
      </div>
    </div>
  );
}
