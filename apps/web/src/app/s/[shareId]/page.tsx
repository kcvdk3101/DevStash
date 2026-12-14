"use client";

import { useQuery } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import { PublicShareView } from "@/components/PublicShareView";
import { api } from "@/lib/api";
import { snippetKeys } from "@/lib/queryKeys";

export default function PublicSharePage() {
  const params = useParams<{ shareId: string }>();
  const shareId = params?.shareId ?? "";

  const shareQuery = useQuery({
    queryKey: snippetKeys.public(shareId),
    queryFn: ({ signal }) => api.getPublicSnippet(shareId, { signal }).then((res) => res.snippet),
    enabled: Boolean(shareId),
  });

  const loading = Boolean(shareId) && (shareQuery.isPending || shareQuery.isFetching);
  const error = !shareId
    ? "Missing share id."
    : shareQuery.isError
      ? shareQuery.error instanceof Error
        ? shareQuery.error.message
        : "Snippet not found"
      : null;

  return (
    <PublicShareView
      snippet={shareId ? (shareQuery.data ?? null) : null}
      loading={loading}
      error={error}
      onRetry={() => {
        if (shareId) {
          void shareQuery.refetch();
        }
      }}
    />
  );
}
