"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useState } from "react";
import { api, type Collection } from "@/lib/api";
import { collectionKeys, snippetKeys } from "@/lib/queryKeys";

/**
 * Manage user collections via TanStack React Query with pending guards and cache invalidation.
 */
export function useCollections(enabled: boolean) {
  const queryClient = useQueryClient();
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) {
      setActionError(null);
    }
  }, [enabled]);

  const collectionsQuery = useQuery({
    queryKey: collectionKeys.lists(),
    queryFn: ({ signal }) => api.listCollections({ signal }),
    enabled,
  });

  const invalidateRelated = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: collectionKeys.lists() }),
      queryClient.invalidateQueries({ queryKey: snippetKeys.lists() }),
      queryClient.invalidateQueries({ queryKey: snippetKeys.palettes() }),
      queryClient.invalidateQueries({ queryKey: snippetKeys.details() }),
    ]);
  }, [queryClient]);

  const clearActionError = useCallback(() => {
    setActionError(null);
  }, []);

  const createMutation = useMutation({
    mutationFn: (name: string) => api.createCollection({ name }),
    onSuccess: invalidateRelated,
  });

  const renameMutation = useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) =>
      api.updateCollection(id, { name }),
    onSuccess: invalidateRelated,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.deleteCollection(id),
    onSuccess: invalidateRelated,
  });

  const createCollection = useCallback(
    async (name: string): Promise<Collection | null> => {
      if (createMutation.isPending) return null;
      setActionError(null);
      try {
        const { collection } = await createMutation.mutateAsync(name.trim());
        return collection;
      } catch (err) {
        setActionError(err instanceof Error ? err.message : "Failed to create collection");
        return null;
      }
    },
    [createMutation]
  );

  const renameCollection = useCallback(
    async (id: string, name: string): Promise<Collection | null> => {
      if (renameMutation.isPending) return null;
      setActionError(null);
      try {
        const { collection } = await renameMutation.mutateAsync({ id, name: name.trim() });
        return collection;
      } catch (err) {
        setActionError(err instanceof Error ? err.message : "Failed to rename collection");
        return null;
      }
    },
    [renameMutation]
  );

  const deleteCollection = useCallback(
    async (id: string): Promise<boolean> => {
      if (deleteMutation.isPending) return false;
      setActionError(null);
      try {
        await deleteMutation.mutateAsync(id);
        return true;
      } catch (err) {
        setActionError(err instanceof Error ? err.message : "Failed to delete collection");
        return false;
      }
    },
    [deleteMutation]
  );

  const retry = useCallback(() => {
    if (!enabled) return Promise.resolve();
    return collectionsQuery.refetch();
  }, [enabled, collectionsQuery]);

  const loading = enabled && collectionsQuery.isPending;
  const error =
    enabled && collectionsQuery.isError
      ? collectionsQuery.error instanceof Error
        ? collectionsQuery.error.message
        : "Failed to load collections"
      : null;

  return {
    collections: enabled ? (collectionsQuery.data?.items ?? []) : [],
    loading,
    error,
    creating: createMutation.isPending,
    renamingId: renameMutation.isPending ? renameMutation.variables.id : null,
    deletingId: deleteMutation.isPending ? deleteMutation.variables : null,
    actionError,
    clearActionError,
    retry,
    createCollection,
    renameCollection,
    deleteCollection,
  };
}
