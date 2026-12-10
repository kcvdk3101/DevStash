"use client";

import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { PublicShareView } from "@/components/PublicShareView";
import { api, type Snippet } from "@/lib/api";

export default function PublicSharePage() {
  const params = useParams<{ shareId: string }>();
  const shareId = params?.shareId ?? "";

  const [snippet, setSnippet] = useState<Snippet | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestIdRef = useRef(0);

  const loadSharedSnippet = useCallback(async () => {
    if (!shareId) {
      setSnippet(null);
      setError("Missing share id.");
      setLoading(false);
      return;
    }

    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError(null);

    try {
      const res = await api.getPublicSnippet(shareId);
      if (requestId !== requestIdRef.current) return;
      setSnippet(res.snippet);
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      setSnippet(null);
      setError(err instanceof Error ? err.message : "Snippet not found");
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [shareId]);

  useEffect(() => {
    void loadSharedSnippet();
    return () => {
      requestIdRef.current += 1;
    };
  }, [loadSharedSnippet]);

  return (
    <PublicShareView
      snippet={snippet}
      loading={loading}
      error={error}
      onRetry={() => void loadSharedSnippet()}
    />
  );
}
