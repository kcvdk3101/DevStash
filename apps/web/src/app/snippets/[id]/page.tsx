"use client";

import { useQuery } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import { SnippetDetailView } from "@/components/SnippetDetailView";
import { api } from "@/lib/api";
import { snippetKeys } from "@/lib/queryKeys";

export default function SnippetDetailPage() {
  const params = useParams<{ id: string }>();
  const snippetId = params?.id ?? "";

  const snippetQuery = useQuery({
    queryKey: snippetKeys.detail(snippetId),
    queryFn: ({ signal }) => api.getSnippet(snippetId, { signal }).then((res) => res.snippet),
    enabled: Boolean(snippetId),
  });

  const loading = Boolean(snippetId) && (snippetQuery.isPending || snippetQuery.isFetching);
  const error = !snippetId
    ? "Missing snippet id."
    : snippetQuery.isError
      ? snippetQuery.error instanceof Error
        ? snippetQuery.error.message
        : "Failed to load snippet"
      : null;

  return (
    <SnippetDetailView
      snippet={snippetId ? (snippetQuery.data ?? null) : null}
      loading={loading}
      error={error}
      onRetry={() => {
        if (snippetId) {
          void snippetQuery.refetch();
        }
      }}
    />
  );
}
