"use client";

import { Check, Copy, Share2, Trash2 } from "lucide-react";
import Link from "next/link";
import { ExternalLinkIcon, PinIcon } from "@/components/icons";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import type { Snippet } from "@/lib/api";

export interface SnippetPreviewProps {
  snippet: Snippet | null;
  pinningId: string | null;
  sharingId: string | null;
  deletingId: string | null;
  actionError: string | null;
  onTogglePin: (snippet: Snippet) => void;
  onToggleShare: (snippet: Snippet) => void;
  onDelete: (id: string) => void;
}

/**
 * Render the selected snippet detail pane with pending-guarded actions and safe clipboard copy.
 */
export function SnippetPreview({
  snippet,
  pinningId,
  sharingId,
  deletingId,
  actionError,
  onTogglePin,
  onToggleShare,
  onDelete,
}: SnippetPreviewProps) {
  const { copied, copyError, copy } = useCopyToClipboard();

  if (!snippet) {
    return (
      <main className="flex-1 overflow-y-auto p-6">
        <div className="flex h-full items-center justify-center text-sm text-zinc-500">
          Select a snippet or create a new one to get started.
        </div>
      </main>
    );
  }

  const isPinning = pinningId === snippet.id;
  const isSharing = sharingId === snippet.id;
  const isDeleting = deletingId === snippet.id;

  return (
    <main className="flex-1 overflow-y-auto p-6">
      <div className="mx-auto max-w-3xl">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold text-white">{snippet.title}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="rounded bg-indigo-500/20 px-2 py-0.5 text-xs text-indigo-300">
                {snippet.language}
              </span>
              {snippet.tags.map((tag) => (
                <span key={tag} className="text-xs text-zinc-400">
                  #{tag}
                </span>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href={`/snippets/${snippet.id}`}
              aria-label="Open snippet detail"
              title="Open snippet detail"
              className="rounded-lg border border-zinc-800 p-1.5 text-zinc-400 hover:border-indigo-500/40 hover:text-indigo-300"
            >
              <ExternalLinkIcon className="h-4 w-4" />
            </Link>
            <button
              type="button"
              disabled={isPinning || isDeleting}
              onClick={() => onTogglePin(snippet)}
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs disabled:opacity-60 ${
                snippet.isPinned
                  ? "border-amber-500/50 bg-amber-500/10 text-amber-300"
                  : "border-zinc-700 bg-zinc-900 text-zinc-300 hover:bg-zinc-800"
              }`}
            >
              <PinIcon className="h-3.5 w-3.5" />
              {snippet.isPinned ? "Pinned" : "Pin"}
            </button>
            <button
              type="button"
              onClick={() => void copy(snippet.content)}
              className="flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-200 hover:bg-zinc-800"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copied ? "Copied" : "Copy"}
            </button>
            <button
              type="button"
              disabled={isSharing || isDeleting}
              onClick={() => onToggleShare(snippet)}
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs disabled:opacity-60 ${
                snippet.isPublic
                  ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-300"
                  : "border-zinc-700 bg-zinc-900 text-zinc-300 hover:bg-zinc-800"
              }`}
            >
              <Share2 className="h-3.5 w-3.5" />
              {snippet.isPublic ? "Public" : "Private"}
            </button>
            <button
              type="button"
              disabled={isDeleting}
              onClick={() => onDelete(snippet.id)}
              className="rounded-lg border border-zinc-800 p-1.5 text-zinc-400 hover:border-rose-500/40 hover:text-rose-400 disabled:opacity-60"
              title="Delete snippet"
              aria-label="Delete snippet"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>

        {actionError && (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-rose-500/40 bg-rose-950/30 px-3 py-2 text-xs text-rose-300"
          >
            {actionError}
          </div>
        )}

        {copyError && (
          <p role="status" className="mb-4 text-xs text-rose-400">
            {copyError}
          </p>
        )}

        {snippet.isPublic && snippet.shareId && (
          <div className="mb-4 rounded-lg border border-emerald-500/30 bg-emerald-500/5 px-3 py-2 text-xs text-emerald-300">
            Public link:{" "}
            <Link href={`/s/${snippet.shareId}`} className="underline">
              /s/{snippet.shareId}
            </Link>
          </div>
        )}

        <pre className="overflow-x-auto rounded-xl border border-zinc-800 bg-[#0f1117] p-4 font-mono text-sm leading-relaxed text-zinc-100">
          <code>{snippet.content}</code>
        </pre>

        {snippet.notes && (
          <div className="mt-5 rounded-xl border border-zinc-800/80 bg-[#0f1117] p-4">
            <h2 className="mb-1 text-xs font-medium uppercase tracking-wider text-zinc-400">
              Runbook Notes
            </h2>
            <p className="whitespace-pre-wrap text-sm text-zinc-300">{snippet.notes}</p>
          </div>
        )}
      </div>
    </main>
  );
}
