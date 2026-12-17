"use client";

import { Check, Copy, Share2, Trash2 } from "lucide-react";
import Link from "next/link";
import { ExternalLinkIcon, PinIcon } from "@/components/icons";
import {
  CARD_SURFACE_CLASS,
  ERROR_ALERT_CLASS,
  EYEBROW_MONO_CLASS,
  pillButtonClass,
} from "@/components/ui/primitives";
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
        <div className="flex h-full items-center justify-center text-sm text-body-muted">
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
            <h1 className="text-2xl font-normal tracking-[-0.025em] text-ink">{snippet.title}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-hairline bg-canvas-soft px-2.5 py-0.5 font-mono text-xs uppercase tracking-[0.08em] text-body">
                {snippet.language}
              </span>
              {snippet.tags.map((tag) => (
                <span key={tag} className="font-mono text-xs text-body-muted">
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
              className={pillButtonClass("iconOutline")}
            >
              <ExternalLinkIcon className="h-4 w-4" />
            </Link>
            <button
              type="button"
              disabled={isPinning || isDeleting}
              onClick={() => onTogglePin(snippet)}
              className={
                snippet.isPinned
                  ? pillButtonClass("sunsetActive", "flex items-center gap-1.5")
                  : pillButtonClass("outlineSm", "flex items-center gap-1.5")
              }
            >
              <PinIcon className="h-3.5 w-3.5" />
              {snippet.isPinned ? "Pinned" : "Pin"}
            </button>
            <button
              type="button"
              onClick={() => void copy(snippet.content)}
              className={pillButtonClass(
                copied ? "outlineSmActive" : "outlineSm",
                "flex items-center gap-1.5"
              )}
            >
              {copied ? <Check className="h-3.5 w-3.5 text-ink" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copied" : "Copy"}
            </button>
            <button
              type="button"
              disabled={isSharing || isDeleting}
              onClick={() => onToggleShare(snippet)}
              className={pillButtonClass(
                snippet.isPublic ? "outlineSmActive" : "outlineSm",
                "flex items-center gap-1.5"
              )}
            >
              <Share2 className="h-3.5 w-3.5" />
              {snippet.isPublic ? "Public" : "Private"}
            </button>
            <button
              type="button"
              disabled={isDeleting}
              onClick={() => onDelete(snippet.id)}
              className={pillButtonClass("dangerIcon")}
              title="Delete snippet"
              aria-label="Delete snippet"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>

        {actionError && (
          <div role="alert" className={`mb-4 px-3 py-2 text-xs ${ERROR_ALERT_CLASS}`}>
            {actionError}
          </div>
        )}

        {copyError && (
          <p role="status" className="mb-4 text-xs text-rose-400">
            {copyError}
          </p>
        )}

        {snippet.isPublic && snippet.shareId && (
          <div className="mb-4 rounded-lg border border-pill-border bg-canvas-soft px-3 py-2 font-mono text-xs text-body">
            Public link:{" "}
            <Link href={`/s/${snippet.shareId}`} className="text-ink underline">
              /s/{snippet.shareId}
            </Link>
          </div>
        )}

        <pre
          className={`overflow-x-auto p-5 font-mono text-sm leading-relaxed text-ink ${CARD_SURFACE_CLASS}`}
        >
          <code>{snippet.content}</code>
        </pre>

        {snippet.notes && (
          <div className={`mt-5 p-5 ${CARD_SURFACE_CLASS}`}>
            <h2 className={`mb-2 ${EYEBROW_MONO_CLASS}`}>Runbook Notes</h2>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-body">{snippet.notes}</p>
          </div>
        )}
      </div>
    </main>
  );
}
