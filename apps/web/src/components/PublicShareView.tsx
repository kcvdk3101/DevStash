"use client";

import { Check, Code2, Copy } from "lucide-react";
import Link from "next/link";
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
      <main className="flex min-h-screen items-center justify-center p-6 text-sm text-zinc-400">
        <div role="status" aria-live="polite">
          Loading shared snippet...
        </div>
      </main>
    );
  }

  if (error || !snippet) {
    return (
      <main className="flex min-h-screen items-center justify-center p-6">
        <div
          role="alert"
          className="w-full max-w-md rounded-xl border border-rose-500/40 bg-rose-950/30 p-6 text-rose-200"
        >
          <p className="text-sm text-rose-300">{error ?? "Snippet not found"}</p>
          <div className="mt-4 flex items-center gap-3">
            <button
              type="button"
              onClick={onRetry}
              className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-500"
            >
              Retry
            </button>
            <Link
              href="/"
              className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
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
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-white">{snippet.title}</h1>
          <p className="mt-1 text-xs text-zinc-400">
            Shared by {snippet.authorName || "Developer"} ·{" "}
            <span className="text-indigo-300">{snippet.language}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={() => void copy(snippet.content)}
          className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-500"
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
      <pre className="overflow-x-auto rounded-xl border border-zinc-800 bg-[#0f1117] p-5 font-mono text-sm text-zinc-100">
        <code>{snippet.content}</code>
      </pre>
      {snippet.notes && (
        <div className="mt-6 rounded-xl border border-zinc-800 bg-[#0f1117] p-4 text-sm text-zinc-300">
          {snippet.notes}
        </div>
      )}
      <footer className="mt-10 flex items-center justify-center gap-1.5 text-xs text-zinc-500">
        <Code2 className="h-3.5 w-3.5 text-indigo-400" /> Powered by DevStash
      </footer>
    </main>
  );
}
