"use client";

import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useState } from "react";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import { api, type Snippet } from "@/lib/api";
import { snippetKeys } from "@/lib/queryKeys";

const PALETTE_DEBOUNCE_MS = 250;
const PALETTE_RESULT_LIMIT = 12;

export interface UseCommandPaletteOptions {
  enabled: boolean;
  onSelectSnippet: (snippet: Snippet) => void;
}

/**
 * Manage Cmd/Ctrl+K Command Palette visibility, debounced React Query search (with AbortSignal),
 * keyboard active-item navigation, and quick-copy feedback.
 */
export function useCommandPalette({ enabled, onSelectSnippet }: UseCommandPaletteOptions) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [lastCopiedId, setLastCopiedId] = useState<string | null>(null);
  const [fillingSnippet, setFillingSnippet] = useState<Snippet | null>(null);
  const {
    copied,
    copyError,
    copy,
    reset: resetCopy,
  } = useCopyToClipboard("Failed to copy snippet to clipboard.");

  const closePalette = useCallback(() => {
    setOpen(false);
    setQuery("");
    setDebouncedQuery("");
    setActiveIndex(0);
    setLastCopiedId(null);
    setFillingSnippet(null);
    resetCopy();
  }, [resetCopy]);

  const openFillView = useCallback(
    (snippet: Snippet) => {
      resetCopy();
      setFillingSnippet(snippet);
    },
    [resetCopy]
  );

  const closeFillView = useCallback(() => {
    resetCopy();
    setFillingSnippet(null);
  }, [resetCopy]);

  useEffect(() => {
    if (!enabled) {
      closePalette();
    }
  }, [enabled, closePalette]);

  useEffect(() => {
    if (!enabled) return;

    function handleGlobalKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (open) {
          closePalette();
        } else {
          setOpen(true);
        }
        return;
      }

      if (e.key === "Escape" && open) {
        e.preventDefault();
        if (fillingSnippet) {
          closeFillView();
        } else {
          closePalette();
        }
      }
    }

    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, [enabled, open, fillingSnippet, closeFillView, closePalette]);

  useEffect(() => {
    if (!open) return;
    if (query === debouncedQuery) return;
    const timer = setTimeout(() => {
      setDebouncedQuery(query);
      setActiveIndex(0);
    }, PALETTE_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [open, query, debouncedQuery]);

  const paletteQuery = useQuery({
    queryKey: snippetKeys.palette(debouncedQuery),
    queryFn: ({ signal }) =>
      api.listSnippets(
        { q: debouncedQuery.trim() || undefined, limit: PALETTE_RESULT_LIMIT },
        { signal }
      ),
    enabled: enabled && open,
  });

  const items = enabled && open ? (paletteQuery.data?.items ?? []) : [];

  const resolvedActiveIndex =
    items.length === 0 ? 0 : Math.min(activeIndex, items.length - 1);

  const moveNext = useCallback(() => {
    if (items.length === 0) return;
    setActiveIndex((prev) => (prev + 1) % items.length);
  }, [items.length]);

  const movePrev = useCallback(() => {
    if (items.length === 0) return;
    setActiveIndex((prev) => (prev - 1 + items.length) % items.length);
  }, [items.length]);

  const selectItem = useCallback(
    (snippet: Snippet) => {
      onSelectSnippet(snippet);
      closePalette();
    },
    [onSelectSnippet, closePalette]
  );

  const selectActive = useCallback(() => {
    const target = items[resolvedActiveIndex];
    if (!target) return;
    selectItem(target);
  }, [items, resolvedActiveIndex, selectItem]);

  const copySnippet = useCallback(
    async (snippet: Snippet): Promise<boolean> => {
      setLastCopiedId(snippet.id);
      return copy(snippet.content);
    },
    [copy]
  );

  const copyText = useCallback(
    async (text: string): Promise<boolean> => {
      return copy(text);
    },
    [copy]
  );

  const copyActive = useCallback(async () => {
    const target = items[resolvedActiveIndex];
    if (!target) return;
    await copySnippet(target);
  }, [items, resolvedActiveIndex, copySnippet]);

  const retry = useCallback(() => {
    if (!enabled || !open) return Promise.resolve();
    return paletteQuery.refetch();
  }, [enabled, open, paletteQuery]);

  const loading = enabled && open && (paletteQuery.isPending || paletteQuery.isFetching);
  const error =
    enabled && open && paletteQuery.isError
      ? paletteQuery.error instanceof Error
        ? paletteQuery.error.message
        : "Failed to search snippets"
      : null;
  const copiedId = copied && !copyError ? lastCopiedId : null;

  return {
    open,
    query,
    setQuery,
    items,
    activeIndex: resolvedActiveIndex,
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
  };
}
