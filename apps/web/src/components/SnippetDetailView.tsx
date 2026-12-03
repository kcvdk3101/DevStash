"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CheckIcon, CopyIcon } from "@/components/icons";
import type { Snippet } from "@/lib/api";

export interface SnippetDetailViewProps {
  snippet: Snippet | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

export function formatSnippetAsMarkdown(snippet: Pick<Snippet, "language" | "content">): string {
  return `\`\`\`${snippet.language}\n${snippet.content}\n\`\`\``;
}

export function SnippetDetailView({
  snippet,
  loading,
  error,
  onRetry,
}: SnippetDetailViewProps) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  async function handleCopyMarkdown(target: Snippet) {
    setCopyError(null);
    if (!navigator.clipboard?.writeText) {
      setCopyError("Clipboard is unavailable in this browser context.");
      return;
    }

    try {
      await navigator.clipboard.writeText(formatSnippetAsMarkdown(target));
      setCopied(true);
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      timerRef.current = setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopyError("Failed to copy Markdown to clipboard.");
    }
  }

  if (loading) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-12">
        <div
          role="status"
          aria-live="polite"
          className="space-y-4 rounded-xl border border-zinc-800 bg-[#0f1117] p-6"
        >
          <div className="h-7 w-1/2 animate-pulse rounded bg-zinc-800" />
          <div className="h-4 w-1/3 animate-pulse rounded bg-zinc-800" />
          <div className="h-40 w-full animate-pulse rounded-lg bg-zinc-900" />
          <p className="text-sm text-zinc-400">Loading snippet...</p>
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-12">
        <div
          role="alert"
          className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-6 text-rose-200"
        >
          <h1 className="text-base font-semibold text-rose-100">Unable to load snippet</h1>
          <p className="mt-1 text-sm text-rose-300">{error}</p>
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

  if (!snippet) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-12">
        <div className="rounded-xl border border-zinc-800 bg-[#0f1117] p-6 text-center">
          <p className="text-sm text-zinc-300">Snippet not found.</p>
          <Link
            href="/"
            className="mt-4 inline-block rounded-lg border border-zinc-700 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
          >
            Back to Home
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-3xl px-4 py-12">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link href="/" className="text-xs text-zinc-400 hover:text-zinc-200">
            ← Back to Snippets
          </Link>
          <h1 className="mt-2 text-2xl font-semibold text-white">{snippet.title}</h1>
          <p className="mt-1 text-xs text-zinc-400">
            <span className="text-indigo-300">{snippet.language}</span>
            {snippet.isPublic ? " · Public" : " · Private"}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleCopyMarkdown(snippet)}
          className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-500"
        >
          {copied ? <CheckIcon /> : <CopyIcon />}
          {copied ? "Copied" : "Copy as Markdown"}
        </button>
      </div>

      {copyError && (
        <p role="status" className="mb-4 text-xs text-rose-400">
          {copyError}
        </p>
      )}

      {snippet.tags.length > 0 && (
        <div className="mb-4 flex flex-wrap gap-2">
          {snippet.tags.map((tag) => (
            <span
              key={tag}
              className="rounded-md border border-zinc-800 bg-zinc-900 px-2 py-0.5 text-xs text-zinc-300"
            >
              #{tag}
            </span>
          ))}
        </div>
      )}

      <pre className="overflow-x-auto rounded-xl border border-zinc-800 bg-[#0f1117] p-5 font-mono text-sm text-zinc-100">
        <code>{snippet.content}</code>
      </pre>

      {snippet.notes && (
        <section className="mt-6 rounded-xl border border-zinc-800 bg-[#0f1117] p-4">
          <h2 className="mb-1 text-xs font-medium uppercase tracking-wide text-zinc-400">
            Notes
          </h2>
          <p className="whitespace-pre-wrap text-sm text-zinc-300">{snippet.notes}</p>
        </section>
      )}
    </main>
  );
}
