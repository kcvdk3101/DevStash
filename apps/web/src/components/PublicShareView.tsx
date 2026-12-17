"use client";

import { Check, Code2, Copy } from "lucide-react";
import Link from "next/link";
import {
  CARD_SURFACE_CLASS,
  ERROR_ALERT_CLASS,
  EYEBROW_MONO_CLASS,
  pillButtonClass,
} from "@/components/ui/primitives";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import type { Snippet } from "@/lib/api";

export interface PublicShareViewProps {
  snippet: Snippet | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

/**
 * Render Loading, Error+Retry, and read-only shared snippet views for public share links.
 */
export function PublicShareView({ snippet, loading, error, onRetry }: PublicShareViewProps) {
  const { copied, copyError, copy } = useCopyToClipboard();

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-canvas p-6">
        <div role="status" aria-live="polite" className={EYEBROW_MONO_CLASS}>
          Loading shared snippet...
        </div>
      </main>
    );
  }

  if (error || !snippet) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-canvas p-6">
        <div role="alert" className={`w-full max-w-md p-6 ${ERROR_ALERT_CLASS}`}>
          <p className="text-sm text-rose-300">{error ?? "Snippet not found"}</p>
          <div className="mt-4 flex items-center gap-3">
            <button
              type="button"
              onClick={onRetry}
              className={pillButtonClass("dangerOutline", "min-h-11 md:min-h-0")}
            >
              Retry
            </button>
            <Link
              href="/"
              className={pillButtonClass("outlineSm", "inline-flex min-h-11 items-center md:min-h-0")}
            >
              Back to Home
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-3xl px-4 py-12">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-normal tracking-[-0.025em] text-ink">{snippet.title}</h1>
          <p className="mt-2 font-mono text-xs uppercase tracking-[0.08em] text-body-muted">
            Shared by {snippet.authorName || "Developer"} ·{" "}
            <span className="text-ink">{snippet.language}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={() => void copy(snippet.content)}
          className={pillButtonClass(
            "primary",
            "flex min-h-11 items-center gap-1.5 px-4 py-2 text-xs md:min-h-0"
          )}
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? "Copied" : "Copy Code"}
        </button>
      </div>
      {copyError && (
        <p role="status" className="mb-4 text-xs text-rose-400">
          {copyError}
        </p>
      )}
      <pre
        className={`overflow-x-auto p-5 font-mono text-sm leading-relaxed text-ink ${CARD_SURFACE_CLASS}`}
      >
        <code>{snippet.content}</code>
      </pre>
      {snippet.notes && (
        <div className={`mt-6 p-5 text-sm leading-relaxed text-body ${CARD_SURFACE_CLASS}`}>
          {snippet.notes}
        </div>
      )}
      <footer className={`mt-10 flex items-center justify-center gap-1.5 ${EYEBROW_MONO_CLASS}`}>
        <Code2 className="h-3.5 w-3.5 text-ink" /> Powered by DevStash
      </footer>
    </main>
  );
}
