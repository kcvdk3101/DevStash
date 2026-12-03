"use client";

import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { SnippetDetailView } from "@/components/SnippetDetailView";
import { api, type Snippet } from "@/lib/api";

export default function SnippetDetailPage() {
  const params = useParams<{ id: string }>();
  const snippetId = params?.id ?? "";

  const [snippet, setSnippet] = useState<Snippet | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestIdRef = useRef(0);

  const loadSnippet = useCallback(async () => {
    if (!snippetId) {
      setSnippet(null);
      setError("Missing snippet id.");
      setLoading(false);
      return;
    }

    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError(null);

    try {
      const res = await api.getSnippet(snippetId);
      if (requestId !== requestIdRef.current) return;
      setSnippet(res.snippet);
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      setSnippet(null);
      setError(err instanceof Error ? err.message : "Failed to load snippet");
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [snippetId]);

  useEffect(() => {
    void loadSnippet();
    return () => {
      requestIdRef.current += 1;
    };
  }, [loadSnippet]);

  return (
    <SnippetDetailView
      snippet={snippet}
      loading={loading}
      error={error}
      onRetry={() => void loadSnippet()}
    />
  );
}
