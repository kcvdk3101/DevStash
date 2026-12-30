"use client";

import { Globe, Search, X } from "lucide-react";
import { useEffect, useMemo, useRef } from "react";
import { PinIcon } from "@/components/icons";
import { ERROR_ALERT_CLASS, pillButtonClass } from "@/components/ui/primitives";
import type { Snippet } from "@/lib/api";
import { countTemplateTokens, parseTemplate } from "@/lib/template";
import { getTechColor } from "@/lib/techColors";

const MAX_VISIBLE_CARD_TAGS = 3;

export interface SnippetListProps {
  snippets: Snippet[];
  total?: number;
  selectedId: string | null;
  query: string;
  loading: boolean;
  isFiltering?: boolean;
  error: string | null;
  hasActiveFilters: boolean;
  hasMore?: boolean;
  loadingMore?: boolean;
  loadMoreError?: string | null;
  onQueryChange: (value: string) => void;
  onSelect: (id: string) => void;
  onRetry: () => void;
  onLoadMore?: () => void;
  onClearFilters: () => void;
  onNewSnippet: () => void;
  className?: string;
}

/**
 * Render the searchable snippet list with smooth live-search updates, infinite scroll,
 * and explicit Loading, Error+Retry, Load-more Error+Retry, and Empty+CTA states.
 */
export function SnippetList({
  snippets,
  total,
  selectedId,
  query,
  loading,
  isFiltering = false,
  error,
  hasActiveFilters,
  hasMore = false,
  loadingMore = false,
  loadMoreError = null,
  onQueryChange,
  onSelect,
  onRetry,
  onLoadMore,
  onClearFilters,
  onNewSnippet,
  className = "",
}: SnippetListProps) {
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const onLoadMoreRef = useRef(onLoadMore);

  useEffect(() => {
    onLoadMoreRef.current = onLoadMore;
  }, [onLoadMore]);

  const canAutoLoad =
    !loading &&
    !error &&
    snippets.length > 0 &&
    !isFiltering &&
    Boolean(onLoadMore) &&
    hasMore &&
    !loadingMore &&
    !loadMoreError;

  useEffect(() => {
    const target = sentinelRef.current;
    if (!target || !canAutoLoad || typeof IntersectionObserver === "undefined") {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          onLoadMoreRef.current?.();
        }
      },
      { rootMargin: "120px" }
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [canAutoLoad]);

  const resolvedTotal = Math.max(total ?? snippets.length, snippets.length);

  const templateMetaById = useMemo(() => {
    const map = new Map<string, { isParameterized: boolean; tokenCount: number }>();
    for (const snippet of snippets) {
      const parsed = parseTemplate(snippet.content);
      map.set(snippet.id, {
        isParameterized: parsed.isParameterized,
        tokenCount: countTemplateTokens(parsed),
      });
    }
    return map;
  }, [snippets]);

  return (
    <section
      aria-label="Snippet list"
      className={`flex min-w-0 flex-col border-hairline bg-canvas-rail md:w-72 md:shrink-0 md:border-r lg:w-80 ${className}`}
    >
      <div className="border-b border-hairline p-3">
        <div className="flex items-center gap-2 rounded-lg border border-hairline bg-canvas-soft px-3 py-2 transition-colors hover:border-border-hover focus-within:border-sky-400/70 focus-within:ring-2 focus-within:ring-sky-400/15">
          <Search className="h-4 w-4 text-body-muted" />
          <input
            type="text"
            aria-label="Search snippets"
            placeholder="Search snippets..."
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            className="w-full bg-transparent text-xs text-ink outline-none placeholder:text-body-muted"
          />
          {query.length > 0 ? (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => onQueryChange("")}
              className="shrink-0 rounded-full p-0.5 text-body-muted transition-colors hover:bg-canvas-mid hover:text-ink"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : (
            <kbd className="hidden shrink-0 rounded-full border border-hairline bg-canvas-card px-1.5 py-0.5 font-mono text-[10px] text-body-muted sm:inline-block">
              ⌘K
            </kbd>
          )}
        </div>
        {isFiltering && (
          <p
            role="status"
            aria-live="polite"
            className="mt-1.5 font-mono text-[11px] uppercase tracking-[0.08em] text-body-muted"
          >
            Updating...
          </p>
        )}
      </div>

      <div className="flex-1 space-y-1.5 overflow-y-auto p-2">
        {loading ? (
          <div role="status" aria-live="polite" className="space-y-2 p-3">
            <div className="h-14 w-full animate-pulse rounded-lg border border-hairline bg-canvas-card" />
            <div className="h-14 w-full animate-pulse rounded-lg border border-hairline bg-canvas-card" />
            <p className="font-mono text-xs uppercase tracking-[0.08em] text-body-muted">
              Loading snippets...
            </p>
          </div>
        ) : error ? (
          <div role="alert" className={`m-2 p-3 text-xs ${ERROR_ALERT_CLASS}`}>
            <p>{error}</p>
            <button
              type="button"
              onClick={onRetry}
              className={pillButtonClass("dangerOutline", "mt-2")}
            >
              Retry
            </button>
          </div>
        ) : snippets.length === 0 ? (
          <div className="p-4 text-xs text-body-muted">
            <p>
              {hasActiveFilters
                ? "No snippets match the current filters."
                : "No snippets found. Create your first one!"}
            </p>
            <div className="mt-3 flex gap-2">
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={onClearFilters}
                  className={pillButtonClass("outlineSm")}
                >
                  Clear filters
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onNewSnippet}
                  className={pillButtonClass("primary", "px-3 py-1.5 text-xs")}
                >
                  Create Snippet
                </button>
              )}
            </div>
          </div>
        ) : (
          <>
            <div className={isFiltering ? "space-y-1.5 opacity-70 transition-opacity" : "space-y-1.5"}>
              {snippets.map((snippet) => {
                const tech = getTechColor(snippet.language);
                const isSelected = snippet.id === selectedId;
                const visibleTags = snippet.tags.slice(0, MAX_VISIBLE_CARD_TAGS);
                const hiddenTagCount = Math.max(0, snippet.tags.length - MAX_VISIBLE_CARD_TAGS);
                const meta = templateMetaById.get(snippet.id);
                const isParameterized = Boolean(meta?.isParameterized);
                const tokenCount = meta?.tokenCount ?? 0;
                const hasStatusBadges = isParameterized || snippet.isPublic;
                return (
                  <button
                    key={snippet.id}
                    type="button"
                    onClick={() => onSelect(snippet.id)}
                    className={`w-full rounded-lg border p-3 text-left transition-all duration-150 active:scale-[0.99] ${
                      isSelected
                        ? `border-pill-border border-l-2 ${tech.accentBorder} bg-canvas-card`
                        : "border-hairline bg-canvas-card/40 hover:border-border-hover hover:bg-canvas-soft"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 flex-1 items-center gap-1.5">
                        {snippet.isPinned && (
                          <span
                            title="Pinned"
                            aria-label="Pinned"
                            className="shrink-0 text-accent-sunset"
                          >
                            <PinIcon className="h-3 w-3" />
                          </span>
                        )}
                        <span className="truncate text-sm font-normal text-ink">
                          {snippet.title}
                        </span>
                      </div>
                      {hasStatusBadges && (
                        <div className="flex shrink-0 items-center gap-1.5">
                          {isParameterized && (
                            <span
                              title={`${tokenCount} template ${tokenCount === 1 ? "variable" : "variables"}`}
                              aria-label="Template variables"
                              className="rounded-full border border-sky-400/35 bg-sky-400/10 px-1.5 py-0.5 font-mono text-[10px] leading-none text-sky-300"
                            >
                              {"{{}}"}
                            </span>
                          )}
                          {snippet.isPublic && (
                            <span
                              title="Public"
                              aria-label="Public"
                              className="inline-flex items-center justify-center rounded-full border border-emerald-400/35 bg-emerald-400/10 p-1 text-emerald-300"
                            >
                              <Globe aria-hidden="true" className="h-2.5 w-2.5" />
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                    {visibleTags.length > 0 && (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        {visibleTags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-full border border-hairline bg-canvas-soft/60 px-2 py-0.5 font-mono text-[10px] text-body-muted"
                          >
                            #{tag}
                          </span>
                        ))}
                        {hiddenTagCount > 0 && (
                          <span className="font-mono text-[10px] text-body-muted">
                            +{hiddenTagCount}
                          </span>
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            {resolvedTotal > 0 && (
              <p className="px-1 pt-2 font-mono text-[11px] uppercase tracking-[0.08em] text-body-muted">
                Showing {snippets.length} of {resolvedTotal}
              </p>
            )}

            {loadMoreError ? (
              <div role="alert" className={`mt-2 p-2.5 text-xs ${ERROR_ALERT_CLASS}`}>
                <p>{loadMoreError}</p>
                {onLoadMore && (
                  <button
                    type="button"
                    onClick={onLoadMore}
                    className={pillButtonClass("dangerOutline", "mt-2")}
                  >
                    Retry
                  </button>
                )}
              </div>
            ) : hasMore && onLoadMore ? (
              <div className="pt-2">
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={onLoadMore}
                  className={pillButtonClass("outline", "w-full px-3 py-2 text-xs")}
                >
                  {loadingMore ? "Loading more..." : "Load more"}
                </button>
                <div ref={sentinelRef} aria-hidden="true" className="h-1" />
              </div>
            ) : null}
          </>
        )}
      </div>
    </section>
  );
}
