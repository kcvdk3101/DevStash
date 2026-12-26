"use client";

import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQueryClient,
  type InfiniteData,
} from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useState } from "react";
import { api, type Snippet, type SnippetListResponse } from "@/lib/api";
import { collectionKeys, snippetKeys, type SnippetListFilters } from "@/lib/queryKeys";
import { extractUniqueTags, sortSnippets } from "@/lib/snippets";

const SEARCH_DEBOUNCE_MS = 250;

export interface CreateSnippetPayload {
  title: string;
  language: string;
  content: string;
  notes?: string;
  tags?: string[];
  isPublic?: boolean;
  isPinned?: boolean;
  collectionId?: string | null;
}

export interface UpdateSnippetPayload {
  title: string;
  language: string;
  content: string;
  notes?: string;
  tags?: string[];
  collectionId?: string | null;
}

type InfiniteSnippetList = InfiniteData<SnippetListResponse, string | undefined>;

function replaceSnippetInInfiniteCache(
  prev: InfiniteSnippetList | undefined,
  updated: Snippet,
  resort: boolean
): InfiniteSnippetList | undefined {
  if (!prev) return prev;

  const hasTarget = prev.pages.some((page) =>
    page.items.some((item) => item.id === updated.id)
  );
  if (!hasTarget) return prev;

  if (!resort) {
    return {
      ...prev,
      pages: prev.pages.map((page) => ({
        ...page,
        items: page.items.map((item) => (item.id === updated.id ? updated : item)),
      })),
    };
  }

  const pageSizes = prev.pages.map((page) => page.items.length);
  const updatedItems = sortSnippets(
    prev.pages.flatMap((page) =>
      page.items.map((item) => (item.id === updated.id ? updated : item))
    )
  );

  let offset = 0;
  const nextPages = prev.pages.map((page, index) => {
    const size = pageSizes[index];
    const slice = updatedItems.slice(offset, offset + size);
    offset += size;
    return {
      ...page,
      items: slice,
      nextCursor: page.hasMore ? (slice[slice.length - 1]?.id ?? null) : (page.nextCursor ?? null),
    };
  });

  return {
    ...prev,
    pages: nextPages,
  };
}

/**
 * Manage dashboard snippet infinite queries (debounced search + keepPreviousData + AbortSignal)
 * and TanStack Query CRUD/pin/share mutations.
 */
export function useSnippets(enabled: boolean) {
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedOverride, setSelectedOverride] = useState<Snippet | null>(null);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [langFilter, setLangFilter] = useState("");
  const [tagFilter, setTagFilter] = useState("");
  const [collectionFilter, setCollectionFilter] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (query === debouncedQuery) return;
    const timer = setTimeout(() => {
      setDebouncedQuery(query);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query, debouncedQuery]);

  useEffect(() => {
    if (!enabled) {
      setSelectedId(null);
      setSelectedOverride(null);
      setQuery("");
      setDebouncedQuery("");
      setLangFilter("");
      setTagFilter("");
      setCollectionFilter("");
      setActionError(null);
    }
  }, [enabled]);

  const filters = useMemo<SnippetListFilters>(
    () => ({
      q: debouncedQuery || undefined,
      lang: langFilter || undefined,
      tag: tagFilter || undefined,
      collectionId: collectionFilter || undefined,
    }),
    [debouncedQuery, langFilter, tagFilter, collectionFilter]
  );

  const snippetsQuery = useInfiniteQuery({
    queryKey: snippetKeys.list(filters),
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) =>
      api.listSnippets(pageParam ? { ...filters, cursor: pageParam } : filters, { signal }),
    getNextPageParam: (lastPage) =>
      lastPage.hasMore && lastPage.nextCursor ? lastPage.nextCursor : undefined,
    placeholderData: keepPreviousData,
    enabled,
  });

  const snippets = useMemo(() => {
    if (!enabled || !snippetsQuery.data) return [];
    const seen = new Set<string>();
    const merged: Snippet[] = [];
    for (const page of snippetsQuery.data.pages) {
      for (const item of page.items) {
        if (!seen.has(item.id)) {
          seen.add(item.id);
          merged.push(item);
        }
      }
    }
    return merged;
  }, [enabled, snippetsQuery.data]);

  const total = enabled
    ? (snippetsQuery.data?.pages[snippetsQuery.data.pages.length - 1]?.total ?? snippets.length)
    : 0;

  useEffect(() => {
    if (!enabled) return;
    setSelectedId((prev) => {
      if (prev && (snippets.some((s) => s.id === prev) || selectedOverride?.id === prev)) {
        return prev;
      }
      return snippets[0]?.id ?? null;
    });
  }, [enabled, snippets, selectedOverride]);

  const allTags = useMemo(() => extractUniqueTags(snippets), [snippets]);
  const selected = useMemo(
    () =>
      snippets.find((s) => s.id === selectedId) ??
      (selectedOverride?.id === selectedId ? selectedOverride : null),
    [snippets, selectedId, selectedOverride]
  );
  const hasActiveFilters = Boolean(query || langFilter || tagFilter || collectionFilter);

  const clearFilters = useCallback(() => {
    setQuery("");
    setDebouncedQuery("");
    setLangFilter("");
    setTagFilter("");
    setCollectionFilter("");
  }, []);

  const selectSnippet = useCallback((id: string) => {
    setSelectedOverride(null);
    setSelectedId(id);
    setActionError(null);
  }, []);

  const selectSnippetItem = useCallback((snippet: Snippet) => {
    setSelectedOverride(snippet);
    setSelectedId(snippet.id);
    setActionError(null);
  }, []);

  const clearDeletedCollection = useCallback((collectionId: string) => {
    setSelectedOverride((prev) =>
      prev?.collectionId === collectionId ? { ...prev, collectionId: null } : prev
    );
  }, []);

  const createMutation = useMutation({
    mutationFn: (payload: CreateSnippetPayload) => api.createSnippet(payload),
    onSuccess: async ({ snippet }) => {
      await queryClient.invalidateQueries({ queryKey: snippetKeys.lists() });
      void queryClient.invalidateQueries({ queryKey: snippetKeys.palettes() });
      void queryClient.invalidateQueries({ queryKey: collectionKeys.lists() });
      setSelectedOverride(snippet);
      setSelectedId(snippet.id);
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateSnippetPayload }) =>
      api.updateSnippet(id, payload),
    onSuccess: async ({ snippet: updated }) => {
      queryClient.setQueriesData<InfiniteSnippetList>(
        { queryKey: snippetKeys.lists() },
        (prev) => replaceSnippetInInfiniteCache(prev, updated, true)
      );
      setSelectedOverride((prev) => (prev?.id === updated.id ? updated : prev));
      await queryClient.invalidateQueries({ queryKey: snippetKeys.lists() });
      void queryClient.invalidateQueries({ queryKey: snippetKeys.palettes() });
      void queryClient.invalidateQueries({ queryKey: snippetKeys.detail(updated.id) });
      void queryClient.invalidateQueries({ queryKey: collectionKeys.lists() });
      if (updated.shareId) {
        void queryClient.invalidateQueries({ queryKey: snippetKeys.public(updated.shareId) });
      }
    },
  });

  const pinMutation = useMutation({
    mutationFn: (snippet: Snippet) =>
      api.updateSnippet(snippet.id, { isPinned: !snippet.isPinned }),
    onSuccess: ({ snippet: updated }) => {
      queryClient.setQueriesData<InfiniteSnippetList>(
        { queryKey: snippetKeys.lists() },
        (prev) => replaceSnippetInInfiniteCache(prev, updated, true)
      );
      setSelectedOverride((prev) => (prev?.id === updated.id ? updated : prev));
      void queryClient.invalidateQueries({ queryKey: snippetKeys.palettes() });
      void queryClient.invalidateQueries({ queryKey: snippetKeys.detail(updated.id) });
    },
  });

  const shareMutation = useMutation({
    mutationFn: (snippet: Snippet) =>
      api.updateSnippet(snippet.id, { isPublic: !snippet.isPublic }),
    onSuccess: ({ snippet: updated }, originalSnippet) => {
      queryClient.setQueriesData<InfiniteSnippetList>(
        { queryKey: snippetKeys.lists() },
        (prev) => replaceSnippetInInfiniteCache(prev, updated, false)
      );
      setSelectedOverride((prev) => (prev?.id === updated.id ? updated : prev));
      void queryClient.invalidateQueries({ queryKey: snippetKeys.palettes() });
      void queryClient.invalidateQueries({ queryKey: snippetKeys.detail(updated.id) });
      const shareId = updated.shareId ?? originalSnippet.shareId;
      if (shareId) {
        void queryClient.invalidateQueries({ queryKey: snippetKeys.public(shareId) });
      }
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.deleteSnippet(id),
    onSuccess: async (_data, id) => {
      queryClient.removeQueries({ queryKey: snippetKeys.detail(id) });
      setSelectedOverride((prev) => (prev?.id === id ? null : prev));
      await queryClient.invalidateQueries({ queryKey: snippetKeys.lists() });
      void queryClient.invalidateQueries({ queryKey: snippetKeys.palettes() });
      void queryClient.invalidateQueries({ queryKey: collectionKeys.lists() });
    },
  });

  const moveCollectionMutation = useMutation({
    mutationFn: ({ id, collectionId }: { id: string; collectionId: string | null }) =>
      api.updateSnippet(id, { collectionId }),
    onSuccess: ({ snippet: updated }) => {
      queryClient.setQueriesData<InfiniteSnippetList>(
        { queryKey: snippetKeys.lists() },
        (prev) => replaceSnippetInInfiniteCache(prev, updated, false)
      );
      setSelectedOverride((prev) => (prev?.id === updated.id ? updated : prev));
      void queryClient.invalidateQueries({ queryKey: snippetKeys.lists() });
      void queryClient.invalidateQueries({ queryKey: snippetKeys.palettes() });
      void queryClient.invalidateQueries({ queryKey: snippetKeys.detail(updated.id) });
      void queryClient.invalidateQueries({ queryKey: collectionKeys.lists() });
    },
  });

  const createSnippet = useCallback(
    async (payload: CreateSnippetPayload): Promise<Snippet | null> => {
      if (createMutation.isPending) return null;

      setActionError(null);
      const { snippet } = await createMutation.mutateAsync(payload);
      return snippet;
    },
    [createMutation]
  );

  const updateSnippet = useCallback(
    async (id: string, payload: UpdateSnippetPayload): Promise<Snippet | null> => {
      if (updateMutation.isPending) return null;

      setActionError(null);
      const { snippet } = await updateMutation.mutateAsync({ id, payload });
      return snippet;
    },
    [updateMutation]
  );

  const togglePin = useCallback(
    async (snippet: Snippet) => {
      if (pinMutation.isPending) return;

      setActionError(null);
      try {
        await pinMutation.mutateAsync(snippet);
      } catch (err) {
        setActionError(err instanceof Error ? err.message : "Failed to update pin status");
      }
    },
    [pinMutation]
  );

  const toggleShare = useCallback(
    async (snippet: Snippet) => {
      if (shareMutation.isPending) return;

      setActionError(null);
      try {
        await shareMutation.mutateAsync(snippet);
      } catch (err) {
        setActionError(err instanceof Error ? err.message : "Failed to update share visibility");
      }
    },
    [shareMutation]
  );

  const deleteSnippet = useCallback(
    async (id: string): Promise<boolean> => {
      if (deleteMutation.isPending) return false;

      setActionError(null);
      try {
        await deleteMutation.mutateAsync(id);
        return true;
      } catch (err) {
        setActionError(err instanceof Error ? err.message : "Failed to delete snippet");
        return false;
      }
    },
    [deleteMutation]
  );

  const moveSnippetCollection = useCallback(
    async (snippet: Snippet, collectionId: string | null) => {
      if (moveCollectionMutation.isPending) return;

      setActionError(null);
      try {
        await moveCollectionMutation.mutateAsync({ id: snippet.id, collectionId });
      } catch (err) {
        setActionError(err instanceof Error ? err.message : "Failed to move snippet");
      }
    },
    [moveCollectionMutation]
  );

  const retry = useCallback(() => {
    if (!enabled) return Promise.resolve();
    return snippetsQuery.refetch();
  }, [enabled, snippetsQuery]);

  const loadMore = useCallback(() => {
    if (
      !enabled ||
      snippetsQuery.isPlaceholderData ||
      !snippetsQuery.hasNextPage ||
      snippetsQuery.isFetchingNextPage
    ) {
      return Promise.resolve();
    }
    return snippetsQuery.fetchNextPage();
  }, [enabled, snippetsQuery]);

  const loading =
    enabled &&
    (snippetsQuery.isPending ||
      (snippetsQuery.isFetching &&
        !snippetsQuery.isPlaceholderData &&
        !snippetsQuery.isFetchingNextPage));
  const isFiltering =
    enabled && snippetsQuery.isPlaceholderData && snippetsQuery.isFetching;
  const listError =
    enabled && snippetsQuery.isError && !snippetsQuery.isFetchNextPageError
      ? snippetsQuery.error instanceof Error
        ? snippetsQuery.error.message
        : "Failed to load snippets"
      : null;
  const loadMoreError =
    enabled && snippetsQuery.isFetchNextPageError
      ? snippetsQuery.error instanceof Error
        ? snippetsQuery.error.message
        : "Failed to load more snippets"
      : null;

  return {
    snippets,
    total,
    selected,
    selectedId,
    selectSnippet,
    selectSnippetItem,
    clearDeletedCollection,
    query,
    setQuery,
    langFilter,
    setLangFilter,
    tagFilter,
    setTagFilter,
    collectionFilter,
    setCollectionFilter,
    hasActiveFilters,
    clearFilters,
    allTags,
    loading,
    isFiltering,
    listError,
    hasMore: enabled && !snippetsQuery.isPlaceholderData && Boolean(snippetsQuery.hasNextPage),
    loadingMore: enabled && snippetsQuery.isFetchingNextPage,
    loadMoreError,
    creating: createMutation.isPending,
    updating: updateMutation.isPending,
    updatingId: updateMutation.isPending ? updateMutation.variables.id : null,
    pinningId: pinMutation.isPending ? pinMutation.variables.id : null,
    sharingId: shareMutation.isPending ? shareMutation.variables.id : null,
    deletingId: deleteMutation.isPending ? deleteMutation.variables : null,
    movingCollectionId: moveCollectionMutation.isPending
      ? moveCollectionMutation.variables.id
      : null,
    actionError,
    retry,
    loadMore,
    createSnippet,
    updateSnippet,
    togglePin,
    toggleShare,
    deleteSnippet,
    moveSnippetCollection,
  };
}
