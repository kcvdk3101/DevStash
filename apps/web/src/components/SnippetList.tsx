"use client";

import { Search } from "lucide-react";
import { useEffect, useRef } from "react";
import { PinIcon } from "@/components/icons";
import type { Snippet } from "@/lib/api";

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

  return (
    <section className="flex w-80 flex-col border-r border-zinc-800/80 bg-[#0d1016]">
      <div className="border-b border-zinc-800/80 p-3">
        <div className="flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5">
          <Search className="h-4 w-4 text-zinc-500" />
          <input
            type="text"
            aria-label="Search snippets"
            placeholder="Search snippets..."
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            className="w-full bg-transparent text-xs text-white outline-none placeholder:text-zinc-500"
          />
        </div>
        {isFiltering && (
          <p role="status" aria-live="polite" className="mt-1.5 text-[11px] text-zinc-400">
            Updating...
          </p>
        )}
      </div>

      <div className="flex-1 space-y-1.5 overflow-y-auto p-2">
        {loading ? (
          <div role="status" aria-live="polite" className="space-y-2 p-3">
            <div className="h-14 w-full animate-pulse rounded-lg bg-zinc-900" />
            <div className="h-14 w-full animate-pulse rounded-lg bg-zinc-900" />
            <p className="text-xs text-zinc-500">Loading snippets...</p>
          </div>
        ) : error ? (
          <div
            role="alert"
            className="m-2 rounded-lg border border-rose-500/40 bg-rose-950/30 p-3 text-xs text-rose-200"
          >
            <p>{error}</p>
            <button
              type="button"
              onClick={onRetry}
              className="mt-2 rounded bg-rose-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-rose-500"
            >
              Retry
            </button>
          </div>
        ) : snippets.length === 0 ? (
          <div className="p-4 text-xs text-zinc-400">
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
                  className="rounded-lg border border-zinc-700 px-2.5 py-1 text-xs text-zinc-200 hover:bg-zinc-800"
                >
                  Clear filters
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onNewSnippet}
                  className="rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-indigo-500"
                >
                  Create Snippet
                </button>
              )}
            </div>
          </div>
        ) : (
          <>
            <div className={isFiltering ? "space-y-1.5 opacity-70 transition-opacity" : "space-y-1.5"}>
              {snippets.map((snippet) => (
                <button
                  key={snippet.id}
                  type="button"
                  onClick={() => onSelect(snippet.id)}
                  className={`w-full rounded-lg border p-3 text-left transition ${
                    snippet.id === selectedId
                      ? "border-indigo-500/60 bg-indigo-500/10"
                      : "border-zinc-800/60 bg-[#11141c] hover:border-zinc-700"
                  }`}
                >
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="flex min-w-0 items-center gap-1.5">
                      {snippet.isPinned && (
                        <span title="Pinned" aria-label="Pinned" className="shrink-0 text-amber-400">
                          <PinIcon className="h-3 w-3" />
                        </span>
                      )}
                      <span className="truncate text-sm font-medium text-white">{snippet.title}</span>
                    </span>
                    <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] text-zinc-300">
                      {snippet.language}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {snippet.tags.map((tag) => (
                      <span key={tag} className="text-[11px] text-zinc-400">
                        #{tag}
                      </span>
                    ))}
                  </div>
                </button>
              ))}
            </div>

            {resolvedTotal > 0 && (
              <p className="px-1 pt-2 text-[11px] text-zinc-500">
                Showing {snippets.length} of {resolvedTotal}
              </p>
            )}

            {loadMoreError ? (
              <div
                role="alert"
                className="mt-2 rounded-lg border border-rose-500/40 bg-rose-950/30 p-2.5 text-xs text-rose-200"
              >
                <p>{loadMoreError}</p>
                {onLoadMore && (
                  <button
                    type="button"
                    onClick={onLoadMore}
                    className="mt-2 rounded bg-rose-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-rose-500"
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
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-900/80 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-zinc-700 hover:bg-zinc-800 disabled:opacity-50"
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
