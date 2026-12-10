"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, type Snippet } from "@/lib/api";
import { extractUniqueTags, sortSnippets } from "@/lib/snippets";

const SEARCH_DEBOUNCE_MS = 250;

export interface CreateSnippetPayload {
  title: string;
  language: string;
  content: string;
  notes?: string;
  tags?: string[];
}

/**
 * Manage dashboard snippet queries (with debounced search + stale-response cancellation)
 * and pending-guarded CRUD/pin/share mutations.
 */
export function useSnippets(enabled: boolean) {
  const [snippets, setSnippets] = useState<Snippet[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [langFilter, setLangFilter] = useState("");
  const [tagFilter, setTagFilter] = useState("");

  const [loading, setLoading] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [pinningId, setPinningId] = useState<string | null>(null);
  const [sharingId, setSharingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const requestIdRef = useRef(0);
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;
  const creatingRef = useRef(false);
  const pinningRef = useRef(false);
  const sharingRef = useRef(false);
  const deletingRef = useRef(false);

  useEffect(() => {
    if (query === debouncedQuery) return;
    const timer = setTimeout(() => {
      setDebouncedQuery(query);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query, debouncedQuery]);

  const loadSnippets = useCallback(async () => {
    if (!enabled || !enabledRef.current) {
      requestIdRef.current += 1;
      setSnippets([]);
      setSelectedId(null);
      setQuery("");
      setDebouncedQuery("");
      setLangFilter("");
      setTagFilter("");
      setListError(null);
      setActionError(null);
      setLoading(false);
      return;
    }

    const requestId = ++requestIdRef.current;
    setLoading(true);
    setListError(null);

    try {
      const res = await api.listSnippets({
        q: debouncedQuery || undefined,
        lang: langFilter || undefined,
        tag: tagFilter || undefined,
      });
      if (requestId !== requestIdRef.current || !enabledRef.current) return;

      setSnippets(res.items);
      setSelectedId((prev) =>
        prev && res.items.some((s) => s.id === prev) ? prev : (res.items[0]?.id ?? null)
      );
    } catch (err) {
      if (requestId !== requestIdRef.current || !enabledRef.current) return;
      setListError(err instanceof Error ? err.message : "Failed to load snippets");
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [enabled, debouncedQuery, langFilter, tagFilter]);

  useEffect(() => {
    void loadSnippets();
    return () => {
      requestIdRef.current += 1;
    };
  }, [loadSnippets]);

  const allTags = useMemo(() => extractUniqueTags(snippets), [snippets]);
  const selected = useMemo(
    () => snippets.find((s) => s.id === selectedId) ?? null,
    [snippets, selectedId]
  );
  const hasActiveFilters = Boolean(query || langFilter || tagFilter);

  const clearFilters = useCallback(() => {
    setQuery("");
    setDebouncedQuery("");
    setLangFilter("");
    setTagFilter("");
  }, []);

  const selectSnippet = useCallback((id: string) => {
    setSelectedId(id);
    setActionError(null);
  }, []);

  const createSnippet = useCallback(
    async (payload: CreateSnippetPayload): Promise<Snippet | null> => {
      if (creatingRef.current) return null;

      creatingRef.current = true;
      setCreating(true);
      setActionError(null);
      try {
        const { snippet } = await api.createSnippet(payload);
        if (!enabledRef.current) return snippet;
        await loadSnippets();
        if (enabledRef.current) {
          setSelectedId(snippet.id);
        }
        return snippet;
      } finally {
        creatingRef.current = false;
        setCreating(false);
      }
    },
    [loadSnippets]
  );

  const togglePin = useCallback(async (snippet: Snippet) => {
    if (pinningRef.current) return;

    pinningRef.current = true;
    setActionError(null);
    setPinningId(snippet.id);
    try {
      const { snippet: updated } = await api.updateSnippet(snippet.id, {
        isPinned: !snippet.isPinned,
      });
      if (!enabledRef.current) return;
      setSnippets((prev) => sortSnippets(prev.map((s) => (s.id === updated.id ? updated : s))));
    } catch (err) {
      if (enabledRef.current) {
        setActionError(err instanceof Error ? err.message : "Failed to update pin status");
      }
    } finally {
      pinningRef.current = false;
      setPinningId(null);
    }
  }, []);

  const toggleShare = useCallback(async (snippet: Snippet) => {
    if (sharingRef.current) return;

    sharingRef.current = true;
    setActionError(null);
    setSharingId(snippet.id);
    try {
      const { snippet: updated } = await api.updateSnippet(snippet.id, {
        isPublic: !snippet.isPublic,
      });
      if (!enabledRef.current) return;
      setSnippets((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
    } catch (err) {
      if (enabledRef.current) {
        setActionError(err instanceof Error ? err.message : "Failed to update share visibility");
      }
    } finally {
      sharingRef.current = false;
      setSharingId(null);
    }
  }, []);

  const deleteSnippet = useCallback(
    async (id: string) => {
      if (deletingRef.current) return;

      deletingRef.current = true;
      setActionError(null);
      setDeletingId(id);
      try {
        await api.deleteSnippet(id);
        if (!enabledRef.current) return;
        await loadSnippets();
      } catch (err) {
        if (enabledRef.current) {
          setActionError(err instanceof Error ? err.message : "Failed to delete snippet");
        }
      } finally {
        deletingRef.current = false;
        setDeletingId(null);
      }
    },
    [loadSnippets]
  );

  return {
    snippets,
    selected,
    selectedId,
    selectSnippet,
    query,
    setQuery,
    langFilter,
    setLangFilter,
    tagFilter,
    setTagFilter,
    hasActiveFilters,
    clearFilters,
    allTags,
    loading,
    listError,
    creating,
    pinningId,
    sharingId,
    deletingId,
    actionError,
    retry: loadSnippets,
    createSnippet,
    togglePin,
    toggleShare,
    deleteSnippet,
  };
}
